import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, RotateCcw } from 'lucide-react';

const SHARED_APP_URL = 'https://bu-jikan.github.io/jikan/';

function getInitialShareUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (
      host &&
      !host.startsWith('ais-dev-') &&
      !host.startsWith('ais-pre-') &&
      host !== 'localhost'
    ) {
      return `${window.location.origin}${window.location.pathname.replace(/index\.html$/, '')}`;
    }
  }
  return SHARED_APP_URL;
}

export function QrShareView() {
  const [targetUrl, setTargetUrl] = useState<string>(getInitialShareUrl);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string>('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    const trimmed = targetUrl.trim();
    if (!trimmed) {
      setQrDataUrl('');
      setQrError('URLを入力するとQRコードが表示されます');
      return;
    }

    let cancelled = false;
    QRCode.toDataURL(trimmed, {
      width: 600,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setQrDataUrl(dataUrl);
          setQrError('');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl('');
          setQrError('有効なURLを入力してください');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [targetUrl]);

  const handleCopyUrl = async () => {
    const text = targetUrl.trim();
    if (!text) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 2000);
        return;
      }
    } catch {
      // Fallback below
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '0';
    textarea.style.width = '1px';
    textarea.style.height = '1px';
    textarea.style.opacity = '0';
    textarea.style.fontSize = '16px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    document.execCommand('copy');
    document.body.removeChild(textarea);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = '勤務時間カリキュレーター_QRコード.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
      {/* Left: QR Code Card */}
      <section className="rounded-xl border border-slate-200 bg-white lg:col-span-5">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">配布用QRコード</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            スマホのカメラで読み取るとそのまま開けます
          </p>
        </div>

        <div className="flex flex-col items-center px-6 py-8">
          {qrDataUrl ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <img
                src={qrDataUrl}
                alt="勤務時間カリキュレーターのQRコード"
                referrerPolicy="no-referrer"
                className="h-60 w-60 object-contain"
              />
            </div>
          ) : (
            <div className="flex h-64 w-64 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-center text-xs text-slate-500">
              {qrError || 'QRコードを生成中...'}
            </div>
          )}

          <p className="mt-4 text-center text-xs font-medium text-slate-700">
            勤務時間カリキュレーター（御殿場南フォーム対応）
          </p>

          <button
            type="button"
            onClick={handleDownloadQr}
            disabled={!qrDataUrl}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>QRコード画像を保存（PNG）</span>
          </button>
        </div>
      </section>

      {/* Right: URL Config & Staff Instructions */}
      <section className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">QRコードのリンク先と使い方</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            印刷して休憩室に貼ったり、画像をLINE等でそのまま共有できます
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          <div className="px-6 py-5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="qr-target-url" className="text-xs font-medium text-slate-600">
                QRコードに設定するURL
              </label>
              <button
                type="button"
                onClick={() => setTargetUrl(SHARED_APP_URL)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>標準の共有URLに戻す</span>
              </button>
            </div>

            <input
              id="qr-target-url"
              type="url"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://..."
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCopyUrl}
                disabled={!targetUrl.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span className="text-emerald-700">URLをコピーしました</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>URLをコピー</span>
                  </>
                )}
              </button>

              {targetUrl.trim() && (
                <a
                  href={targetUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <span>リンク先を別タブで確認</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          <div className="px-6 py-5">
            <h3 className="text-sm font-semibold text-slate-900">
              他のスタッフに使ってもらう手順
            </h3>
            <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-700">
              <li>
                <span className="font-semibold text-slate-900">01. ログイン不要でそのまま開けます：</span>
                スマホのカメラでQRコードを読み取ると、ログインやアプリ登録なしで計算画面が直接開きます。
              </li>
              <li>
                <span className="font-semibold text-slate-900">02. QRコードを配布：</span>
                左の「QRコード画像を保存（PNG）」で保存し、印刷して掲示するか、画像をグループLINE等に送信してください。
              </li>
              <li>
                <span className="font-semibold text-slate-900">03. 氏名について：</span>
                初めて開いたときの氏名は空欄になっています。初回だけご自身のフルネームを入力してもらうと、そのスマホでは次回から自分の名前が自動保存されます。
              </li>
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
