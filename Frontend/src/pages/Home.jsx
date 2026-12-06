import { useEffect, useMemo, useRef, useState } from 'react';
import {
  createQr,
  previewQr,
  fetchQrBlobUrl,
} from '../api';
import {
  IconLink,
  IconDownload,
  IconCopy,
  IconRefresh,
  IconUpload,
  IconX,
  IconSparkles,
} from '../components/icons';

const EXPIRY_OPTIONS = [
  { key: '7d', label: '7 days' },
  { key: '15d', label: '15 days' },
  { key: '30d', label: '30 days' },
  { key: 'never', label: 'Never' },
  { key: 'custom', label: 'Custom' },
];

const UNITS = [
  { key: 'seconds', label: 'Seconds' },
  { key: 'minutes', label: 'Minutes' },
  { key: 'hours', label: 'Hours' },
  { key: 'days', label: 'Days' },
  { key: 'weeks', label: 'Weeks' },
  { key: 'months', label: 'Months' },
];

const DOT_STYLES = [
  { key: 'square', label: 'Square' },
  { key: 'rounded', label: 'Rounded' },
  { key: 'dots', label: 'Dots' },
  { key: 'classy', label: 'Classy' },
];

const EYE_STYLES = [
  { key: 'square', label: 'Square' },
  { key: 'rounded', label: 'Rounded' },
  { key: 'circle', label: 'Circle' },
];

const DEFAULT_STYLE = {
  fg: '#111827',
  bg: '#ffffff',
  eyeColor: '#111827',
  dotStyle: 'rounded',
  eyeStyle: 'rounded',
  logoData: '',
  centerText: '',
  caption: '',
};

function ColorField({ label, value, onChange }) {
  return (
    <div>
      <label className="field-label">{label}</label>
      <div className="color-field">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label} color picker`}
        />
        <input
          className="input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label} hex value`}
          spellCheck="false"
        />
      </div>
    </div>
  );
}

export default function Home() {
  const [url, setUrl] = useState('');
  const [expiryType, setExpiryType] = useState('7d');
  const [customAmount, setCustomAmount] = useState('5');
  const [customUnit, setCustomUnit] = useState('minutes');
  const [style, setStyle] = useState(DEFAULT_STYLE);
  const [logoName, setLogoName] = useState('');
  const [showCustomize, setShowCustomize] = useState(true);

  const [previewSrc, setPreviewSrc] = useState(null);
  const [result, setResult] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const toastTimer = useRef(null);
  const previewObjUrl = useRef(null);
  const fileInputRef = useRef(null);

  function showToast(msg) {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2400);
  }

  const update = (patch) => setStyle((s) => ({ ...s, ...patch }));

  /* ---------- live preview (debounced) ---------- */
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { svg } = await previewQr(style);
        if (cancelled) return;
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        const objUrl = URL.createObjectURL(blob);
        if (previewObjUrl.current) URL.revokeObjectURL(previewObjUrl.current);
        previewObjUrl.current = objUrl;
        setPreviewSrc(objUrl);
      } catch {
        /* keep the last successful preview */
      }
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style.fg, style.bg, style.eyeColor, style.dotStyle, style.eyeStyle, style.logoData, style.centerText, style.caption]);

  useEffect(() => () => previewObjUrl.current && URL.revokeObjectURL(previewObjUrl.current), []);

  /* ---------- logo upload ---------- */
  function onLogoFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Logo must be an image file.');
      return;
    }
    if (file.size > 300 * 1024) {
      setError('Logo file is too large (max 300 KB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      update({ logoData: reader.result });
      setLogoName(file.name);
      setError('');
    };
    reader.onerror = () => setError('Could not read the logo file.');
    reader.readAsDataURL(file);
  }

  /* ---------- generate ---------- */
  async function onGenerate(e) {
    e.preventDefault();
    setError('');
    try {
      new URL(url);
    } catch {
      setError('Please enter a valid link (e.g. https://example.com).');
      return;
    }

    if (expiryType === 'custom' && (!Number(customAmount) || Number(customAmount) <= 0)) {
      setError('Enter a valid custom expiry amount.');
      return;
    }

    setGenerating(true);
    try {
      const data = await createQr({
        url: url.trim(),
        expiry: {
          type: expiryType,
          amount: expiryType === 'custom' ? Number(customAmount) : undefined,
          unit: expiryType === 'custom' ? customUnit : undefined,
        },
        style,
      });
      setResult(data);
      showToast('QR code created');
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  /* ---------- result actions ---------- */
  async function download(format) {
    try {
      const blobUrl = await fetchQrBlobUrl(result.id, format);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `qrfly-${result.id}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
      showToast(`Downloading ${format.toUpperCase()}...`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(result.shortUrl);
      showToast('Link copied to clipboard');
    } catch {
      setError('Could not copy the link.');
    }
  }

  function createAnother() {
    setResult(null);
    setUrl('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const expiryText = useMemo(() => {
    if (!result) return '';
    if (!result.expiresAt) return 'Never expires';
    const d = new Date(result.expiresAt);
    return `Expires ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}, ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
  }, [result]);

  const qrImageSrc = result ? `/api/qr/${result.id}/image?format=svg&t=${result.createdAt}` : previewSrc;

  return (
    <>
      <div className="container">
        <section className="hero">
          <h1>
            Beautiful QR codes,
            <br />
            <span className="grad">built in seconds.</span>
          </h1>
          <p>
            Paste a link, pick an expiry, style it with colors, shapes and a logo — then download. Free,
            no sign-up required.
          </p>
        </section>

        <form className="workplace" onSubmit={onGenerate}>
          {/* ============ Left: form ============ */}
          <div className="card">
            <div className="section-label">1 · Your link</div>
            <div className="url-wrap">
              <IconLink />
              <input
                className="input input-lg"
                type="url"
                placeholder="https://example.com/your-page"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="section-label">2 · Link expiry</div>
            <div className="segmented">
              {EXPIRY_OPTIONS.map((opt) => (
                <button
                  type="button"
                  key={opt.key}
                  className={`seg ${expiryType === opt.key ? 'active' : ''}`}
                  onClick={() => setExpiryType(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {expiryType === 'custom' && (
              <div className="custom-expiry">
                <input
                  className="input"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="e.g. 5"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                />
                <select className="select" value={customUnit} onChange={(e) => setCustomUnit(e.target.value)}>
                  {UNITS.map((u) => (
                    <option key={u.key} value={u.key}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {expiryType !== 'never' && expiryType !== 'custom' && (
              <p className="field-hint">
                The QR stops working automatically after the expiry passes.
              </p>
            )}

            <div className="section-label">3 · Customize style</div>
            <div className="style-grid">
              <ColorField label="QR color" value={style.fg} onChange={(v) => update({ fg: v })} />
              <ColorField label="Background" value={style.bg} onChange={(v) => update({ bg: v })} />
              <ColorField label="Corner eyes" value={style.eyeColor} onChange={(v) => update({ eyeColor: v })} />
            </div>

            <div className="style-grid" style={{ marginTop: 16 }}>
              <div>
                <label className="field-label">Dot shape</label>
                <select className="select" value={style.dotStyle} onChange={(e) => update({ dotStyle: e.target.value })}>
                  {DOT_STYLES.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label">Corner shape</label>
                <select className="select" value={style.eyeStyle} onChange={(e) => update({ eyeStyle: e.target.value })}>
                  {EYE_STYLES.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="style-grid" style={{ marginTop: 16 }}>
              <div>
                <label className="field-label">Logo in the middle</label>
                {!style.logoData ? (
                  <>
                    <div className="upload-zone" onClick={() => fileInputRef.current?.click()}>
                      <IconUpload />
                      Upload an image (max 300 KB)
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
                      hidden
                      onChange={onLogoFile}
                    />
                  </>
                ) : (
                  <div className="logo-preview">
                    <img src={style.logoData} alt="logo preview" />
                    <span className="name">{logoName}</span>
                    <button
                      type="button"
                      className="remove-btn"
                      title="Remove logo"
                      onClick={() => {
                        update({ logoData: '' });
                        setLogoName('');
                      }}
                    >
                      <IconX />
                    </button>
                  </div>
                )}
              </div>
              <div>
                <label className="field-label">Text in the middle</label>
                <input
                  className="input"
                  placeholder="e.g. SALE (max 8 chars)"
                  maxLength={8}
                  value={style.centerText}
                  disabled={!!style.logoData}
                  onChange={(e) => update({ centerText: e.target.value })}
                />
                {style.logoData ? (
                  <p className="field-hint">A logo is set, so center text is hidden.</p>
                ) : (
                  <p className="field-hint">Short text works best (2–8 characters).</p>
                )}
              </div>
            </div>

            <div className="style-grid" style={{ marginTop: 16 }}>
              <div>
                <label className="field-label">Text under the QR</label>
                <input
                  className="input"
                  placeholder="e.g. Scan me · Offer valid till Dec 31"
                  maxLength={80}
                  value={style.caption}
                  onChange={(e) => update({ caption: e.target.value })}
                />
                <p className="field-hint">Optional caption printed below the code.</p>
              </div>
            </div>

            {error && <p className="error-text">{error}</p>}

            <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={generating} style={{ marginTop: 24 }}>
              {generating ? 'Generating...' : 'Generate QR code'}
            </button>
          </div>

          {/* ============ Right: preview / result ============ */}
          <div className="preview-card card">
            <div className="section-label">
              <IconSparkles style={{ verticalAlign: '-4px', marginRight: 6, color: 'var(--accent)' }} />
              {result ? 'Your QR code' : 'Live preview'}
            </div>
            <div className="preview-frame">
              {qrImageSrc ? <img src={qrImageSrc} alt="QR code preview" /> : <div className="spinner" />}
            </div>

            {result ? (
              <>
                <div className="result-meta">
                  <div className="meta-row">
                    <span className="k">Encoded link</span>
                    <a className="v" style={{ color: 'var(--accent)' }} href={result.shortUrl} target="_blank" rel="noreferrer" title={result.shortUrl}>
                      {result.shortUrl}
                    </a>
                  </div>
                  <div className="meta-row">
                    <span className="k">Expiry</span>
                    <span className="v">{expiryText}</span>
                  </div>
                </div>
                <div className="result-actions">
                  <button className="btn btn-primary" onClick={() => download('png')}>
                    <IconDownload /> PNG
                  </button>
                  <button className="btn btn-ghost" onClick={() => download('svg')}>
                    <IconDownload /> SVG
                  </button>
                  <button className="btn btn-ghost" onClick={copyLink}>
                    <IconCopy /> Copy link
                  </button>
                  <button className="btn btn-ghost" onClick={createAnother}>
                    <IconRefresh /> New QR
                  </button>
                </div>
              </>
            ) : (
              <p className="field-hint" style={{ marginTop: 14 }}>
                This is a live preview of your style. Generate the code to make it scannable and
                downloadable.
              </p>
            )}
          </div>
        </form>
      </div>

      <div className={`toast ${toast ? 'show' : ''}`}>{toast}</div>
    </>
  );
}
