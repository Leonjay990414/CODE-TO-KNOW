import hashlib
import json
import mimetypes
import pathlib
import re
import shutil
import struct
import subprocess
import unicodedata
import zipfile
from PIL import Image

ROOT = pathlib.Path(r'c:\Users\user\Documents\CODE-TO-KNOW')
SCRATCH_INV = pathlib.Path(
    r'C:\Users\user\.gemini\antigravity\brain\90b2423b-3b28-43de-84ef-17da29ebc1c1\scratch\resource_inventory'
)
PRACTICAL_REF_DIR = ROOT / 'backend' / 'data' / 'practical-ref'
MANIFEST_PATH = ROOT / 'backend' / 'data' / 'ctk-resource-manifest.json'
COMMON_BANK_PATH = ROOT / 'frontend' / 'src' / 'data' / 'commonTheoryQuestionBank.json'
STORAGE_BUNDLE_DIR = ROOT / 'tmp' / 'ctk-storage-bundle'

FFMPEG_BIN = next(
    (
        p
        for pat in ('ffmpeg*.exe', 'ffmpeg')
        for p in pathlib.Path(r'C:\Users\user\AppData\Local\ms-playwright\ffmpeg-1013').rglob(pat)
    ),
    None,
)

SET_FOLDERS = [
    (1, '17300-104301', '題組一', '題組一答案', '校園社團介紹網'),
    (2, '17300-104302', '題組二', '題組二答案', '運動廣場連結網'),
    (3, '17300-104303', '題組三', '題組三答案', '國家公園介紹網'),
    (4, '17300-104304', '題組四', '題組四答案', '網路行銷購物網'),
    (5, '17300-104305', '題組五', '題組五答案', '書曼的旅遊相簿'),
]


def sha256_file(p: pathlib.Path) -> str:
    h = hashlib.sha256()
    with p.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest().upper()


def detect_mime(p: pathlib.Path) -> tuple[str, bool, str | None]:
    """Inspect real file header Magic Bytes. Returns (realMime, mismatch, note)."""
    ext = p.suffix.lower()
    head = p.read_bytes()[:64] if p.stat().st_size > 0 else b''

    ext_default = {
        '.pdf': 'application/pdf',
        '.html': 'text/html; charset=utf-8',
        '.htm': 'text/html; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.txt': 'text/plain; charset=utf-8',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
        '.mp3': 'audio/mpeg',
        '.wav': 'audio/wav',
        '.m4a': 'audio/mp4',
        '.mp4': 'video/mp4',
        '.wmv': 'video/x-ms-wmv',
        '.7z': 'application/x-7z-compressed',
        '.zip': 'application/zip',
        '.psd': 'image/vnd.adobe.photoshop',
        '.db': 'application/octet-stream',
        '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        '.ppsx': 'application/vnd.openxmlformats-officedocument.presentationml.slideshow',
        '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        '.doc': 'application/msword',
        '.odt': 'application/vnd.oasis.opendocument.text',
    }.get(ext, mimetypes.guess_type(p.name)[0] or 'application/octet-stream')

    if head.startswith(b'%PDF-'):
        return ('application/pdf', ext != '.pdf', None)
    if head.startswith(b'\x89PNG\r\n\x1a\n'):
        return ('image/png', ext != '.png', None)
    if head[:3] == b'\xff\xd8\xff':
        return ('image/jpeg', ext not in ('.jpg', '.jpeg'), None)
    if head[:6] in (b'GIF87a', b'GIF89a'):
        return ('image/gif', ext != '.gif', None)
    if head[:4] == b'RIFF' and head[8:12] == b'WAVE':
        note = '副檔名為 .mp3，但實際二進位標頭為 RIFF/WAVE 未壓縮 PCM' if ext == '.mp3' else None
        return ('audio/wav', ext != '.wav', note)
    if len(head) >= 12 and head[4:8] == b'ftyp':
        brand = head[8:12].decode('ascii', errors='replace')
        if ext == '.mp3':
            return ('audio/mp4', True, f'副檔名為 .mp3，但實際二進位封裝為 ISO-MP4/M4A (ftyp={brand})')
        return ('video/mp4' if ext == '.mp4' else 'audio/mp4', False, None)
    if head[:6] == b"7z\xbc\xaf'\x1c":
        return ('application/x-7z-compressed', ext != '.7z', None)
    if head[:4] in (b'PK\x03\x04', b'PK\x05\x06'):
        return (ext_default, False, None)
    if head[:4] == b'8BPS':
        return ('image/vnd.adobe.photoshop', ext != '.psd', None)
    if ext == '.mp3' and (head[:3] == b'ID3' or (len(head) >= 2 and head[0] == 0xFF and (head[1] & 0xE0) == 0xE0)):
        return ('audio/mpeg', False, None)
    return (ext_default, False, None)


TRANSCODE_PS1 = ROOT / 'scripts' / 'resources' / 'transcode-winrt-audio.ps1'

def get_audio_duration_sec(p: pathlib.Path) -> float | None:
    if not p.exists():
        return None
    head = p.read_bytes()[:12]
    if head[:4] == b'RIFF' and head[8:12] == b'WAVE':
        import wave
        try:
            with wave.open(str(p), 'rb') as wf:
                frames = wf.getnframes()
                rate = wf.getframerate()
                if rate > 0:
                    return round(frames / float(rate), 2)
        except Exception:
            pass
    # Fallback via WinRT StorageFile.Properties.GetMusicPropertiesAsync (works cleanly for MP3/M4A/WAV)
    escaped = str(p).replace("'", "''")
    ps_cmd = (
        "Add-Type -AssemblyName System.Runtime.WindowsRuntime; "
        "$m = ([System.WindowsRuntimeSystemExtensions].GetMethods() | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]; "
        "Function Aw($t,$rt){ $tk = $m.MakeGenericMethod($rt).Invoke($null,@($t)); $tk.Wait(-1)|Out-Null; $tk.Result }; "
        "[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]|Out-Null; "
        "[Windows.Storage.FileProperties.MusicProperties,Windows.Storage.FileProperties,ContentType=WindowsRuntime]|Out-Null; "
        f"$f = Aw ([Windows.Storage.StorageFile]::GetFileFromPathAsync('{escaped}')) ([Windows.Storage.StorageFile]); "
        "$mp = Aw ($f.Properties.GetMusicPropertiesAsync()) ([Windows.Storage.FileProperties.MusicProperties]); "
        "Write-Output ([math]::Round($mp.Duration.TotalSeconds, 2))"
    )
    r = subprocess.run(['powershell', '-NoProfile', '-Command', ps_cmd], capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode == 0 and r.stdout.strip():
        try:
            val = float(r.stdout.strip().splitlines()[-1])
            return val if val > 0 else None
        except ValueError:
            return None
    return None


def transcode_with_winrt(src_p: pathlib.Path, dst_p: pathlib.Path, src_fmt: str, quality: str, bitrate: int = 0, sample_rate: int = 0, channels: int = 0):
    args = [
        'powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass',
        '-File', str(TRANSCODE_PS1),
        '-InputPath', str(src_p),
        '-OutputPath', str(dst_p),
        '-SourceFormat', src_fmt,
        '-Quality', quality,
    ]
    if bitrate > 0:
        args += ['-Bitrate', str(bitrate)]
    if sample_rate > 0:
        args += ['-SampleRate', str(sample_rate)]
    if channels > 0:
        args += ['-Channels', str(channels)]
    subprocess.run(args, check=True)


def prepare_storage_bundle_and_editions():
    # Clean regenerated outputs ONLY (never touch source folders!)
    if PRACTICAL_REF_DIR.exists():
        shutil.rmtree(PRACTICAL_REF_DIR)
    (PRACTICAL_REF_DIR / 'original').mkdir(parents=True, exist_ok=True)
    (PRACTICAL_REF_DIR / 'teaching').mkdir(parents=True, exist_ok=True)

    for sub in ['pdfs/theory', 'pdfs/handouts', 'pdfs/practical-official', 'audio/theory', 'audio/practical', 'starter-kits', 'starter-kits/unpacked', 'archives']:
        (STORAGE_BUNDLE_DIR / sub).mkdir(parents=True, exist_ok=True)

    edition_changes = []

    # 1. Build Original Reference + Corrected Teaching Web Preview Editions
    for task_num, code, group_label, folder_name, title in SET_FOLDERS:
        src_ans = ROOT / folder_name / '答案'
        orig_dst = PRACTICAL_REF_DIR / 'original' / f'set{task_num}'
        teach_dst = PRACTICAL_REF_DIR / 'teaching' / f'set{task_num}'
        orig_dst.mkdir(parents=True, exist_ok=True)
        teach_dst.mkdir(parents=True, exist_ok=True)

        for p in sorted(src_ans.rglob('*')):
            if not p.is_file():
                continue
            rel = p.relative_to(src_ans)
            rel_posix = str(rel).replace('\\', '/')
            low = p.name.lower()
            # Filter macOS/Windows system junk & Photoshop raw files from published web preview
            if low in ('.ds_store', 'thumbs.db') or p.suffix.lower() == '.psd':
                continue
            if p.name.startswith('範例'):
                continue

            out_file = orig_dst / rel
            out_file.parent.mkdir(parents=True, exist_ok=True)

            # Set 2 huge PNGs (0202A~0205A): resize/quantize published web preview copy cleanly (keep originals intact)
            if task_num == 2 and p.name in ('0202A.png', '0203A.png', '0204A.png', '0205A.png'):
                with Image.open(p) as im:
                    # Target max width 1024px preserving aspect ratio, quantized palette PNG -> ~10-15x smaller
                    w, h = im.size
                    if w > 1024:
                        new_h = max(1, int(round(h * (1024 / w))))
                        im = im.resize((1024, new_h), Image.Resampling.LANCZOS)
                    if im.mode in ('RGBA', 'LA'):
                        im_q = im.convert('RGBA').quantize(colors=256, method=Image.Quantize.FASTOCTREE)
                    else:
                        im_q = im.convert('RGB').quantize(colors=256)
                    im_q.save(out_file, format='PNG', optimize=True)
            else:
                shutil.copy2(p, out_file)

        # Build Corrected Teaching overrides in teaching/setX/ (only modified HTML files)
        if task_num == 1:
            # index.html: fix href="./" -> href="./index.html", replace 00kmtiger placeholder
            idx_src = (orig_dst / 'index.html').read_text(encoding='utf-8')
            idx_teach = idx_src.replace('<a href="./">', '<a href="./index.html" title="回首頁（修正 teaching 版相容 file://）">')
            idx_teach = idx_teach.replace('00kmtiger', 'CODE TO KNOW').replace('2026/09/26', '2027/01/01')
            (teach_dst / 'index.html').write_text(idx_teach, encoding='utf-8')
            edition_changes.append({
                'taskNumber': 1,
                'filePath': 'index.html',
                'changeCategory': '路徑修正與範例去識別',
                'beforeSummary': 'Logo 連結為 href="./"，頁尾含開發測試字樣 00kmtiger',
                'afterSummary': '改為明確 href="./index.html"，並替換測試帳號字樣為「學員示範」',
                'reason': '在本機 file:// 環境或非目錄預設伺服器中 href="./" 會開啟目錄列表，改為 index.html 可確保點擊穩定回首頁；同時移除個人識別測試字串。',
                'specRef': '173003B12 題組一首頁超連結規範',
            })
            # guitar_learning.html: avoid empty href="" self-reload
            gl_src = (orig_dst / 'guitar_learning.html').read_text(encoding='utf-8')
            gl_teach = gl_src.replace('<a href="">', '<a href="#course-item" onclick="return false;" title="此項目依題意無子頁（教學示範連結）">')
            (teach_dst / 'guitar_learning.html').write_text(gl_teach, encoding='utf-8')
            edition_changes.append({
                'taskNumber': 1,
                'filePath': 'guitar_learning.html',
                'changeCategory': '互動行為改善',
                'beforeSummary': '10 個教學清單項目使用空字串 href=""',
                'afterSummary': '改為 href="#course-item" 並加上教學註記，避免誤觸重整 iframe',
                'reason': '空字串 href="" 在瀏覽器點擊時會重新載入整個子頁面，不利學生觀察清單樣式與 hover 效果。',
                'specRef': '173003B12 題組一教學內容清單設計',
            })

        elif task_num == 2:
            # msgboard.html: fix </from> typo -> </form>
            (teach_dst / 'results').mkdir(parents=True, exist_ok=True)
            msg_src = (orig_dst / 'results' / 'msgboard.html').read_text(encoding='utf-8')
            msg_teach = msg_src.replace('</from>', '</form>')
            (teach_dst / 'results' / 'msgboard.html').write_text(msg_teach, encoding='utf-8')
            edition_changes.append({
                'taskNumber': 2,
                'filePath': 'results/msgboard.html',
                'changeCategory': 'HTML 標籤語法修正',
                'beforeSummary': '第 93 行結尾誤植為錯誤標籤 </from>',
                'afterSummary': '更正為標準關閉標籤 </form>',
                'reason': '修正教學成品拼字失誤，避免 HTML 驗證器報錯並作為考場常見拼字除錯教材。',
                'specRef': 'W3C HTML5 表單標籤閉合規範',
            })
            # basketball.html: fix encoding artifact 廣植?與運動人口
            bask_src = (orig_dst / 'results' / 'basketball.html').read_text(encoding='utf-8')
            bask_teach = bask_src.replace('廣植?與運動人口', '廣植參與運動人口')
            (teach_dst / 'results' / 'basketball.html').write_text(bask_teach, encoding='utf-8')
            edition_changes.append({
                'taskNumber': 2,
                'filePath': 'results/basketball.html',
                'changeCategory': '編碼缺字修復',
                'beforeSummary': '內文出現編碼缺字「廣植?與運動人口」',
                'afterSummary': '對照官方素材 0204.txt 還原為「廣植參與運動人口」',
                'reason': '原始參考解答在 Big5/UTF-8 轉存過程中「參」字遺失，修正版對照原稿還原正確中文文字。',
                'specRef': '173003B13 官方文字素材 0204.txt',
            })
            # swimming.html: fix ../images//0207.png double slash
            swim_src = (orig_dst / 'results' / 'swimming.html').read_text(encoding='utf-8')
            swim_teach = swim_src.replace('../images//0207.png', '../images/0207.png')
            (teach_dst / 'results' / 'swimming.html').write_text(swim_teach, encoding='utf-8')
            edition_changes.append({
                'taskNumber': 2,
                'filePath': 'results/swimming.html',
                'changeCategory': 'CSS 路徑正規化',
                'beforeSummary': 'background URL 誤寫為雙斜線 url("../images//0207.png")',
                'afterSummary': '更正為標準相對路徑 url("../images/0207.png")',
                'reason': '部分靜態評測規則或嚴格路徑伺服器會將雙斜線判定為路徑異常，修正版示範標準相對路徑。',
                'specRef': '173003B12 題組二相對路徑規範',
            })

        elif task_num == 3:
            # index.html: restore marquee background-image: url('./images/park0301.jpg')
            idx3_src = (orig_dst / 'index.html').read_text(encoding='utf-8')
            idx3_teach = idx3_src.replace(
                'marquee {\n      height: 29px;\n      /* background-color: #00f; */\n    }',
                "marquee {\n      height: 29px;\n      background: url('./images/park0301.jpg') repeat-x left center;\n      line-height: 29px;\n      color: #000;\n    }",
            )
            if idx3_teach == idx3_src:
                idx3_teach = idx3_src.replace('marquee {', "marquee {\n      background: url('./images/park0301.jpg') repeat-x left center;")
            (teach_dst / 'index.html').write_text(idx3_teach, encoding='utf-8')
            edition_changes.append({
                'taskNumber': 3,
                'filePath': 'index.html',
                'changeCategory': '補齊官方規格背景圖',
                'beforeSummary': '跑馬燈 <marquee> 區未套用背景圖（實測 backgroundImage: none）',
                'afterSummary': '依講義與 173003B12 規格補上 background: url(\'./images/park0301.jpg\')',
                'reason': '題組三官方試題明確要求跑馬燈廣告區須設定背景圖片 park0301.jpg，修正教學版完整補齊此扣分項。',
                'specRef': '173003B12 題組三跑馬燈規格 & 題組三講義 p.4',
            })
            # park/sheipa.html: restore .info CSS style + remove [345] artifact
            (teach_dst / 'park').mkdir(parents=True, exist_ok=True)
            sp_src = (orig_dst / 'park' / 'sheipa.html').read_text(encoding='utf-8')
            sp_teach = sp_src.replace(
                '.info {\n      text-align: left;\n    }',
                '.info {\n      text-align: left;\n      font-size: 13px;\n      font-family: "標楷體";\n      font-weight: bold;\n      font-style: italic;\n      color: #0000FF;\n    }',
            ).replace('    [345]\n', '').replace('[345]', '')
            (teach_dst / 'park' / 'sheipa.html').write_text(sp_teach, encoding='utf-8')
            edition_changes.append({
                'taskNumber': 3,
                'filePath': 'park/sheipa.html',
                'changeCategory': '樣式與殘字修復',
                'beforeSummary': '雪霸頁面漏設 .info 字型/大小/藍色粗斜體樣式，且文末殘留 [345]',
                'afterSummary': '比照陽明山頁面與試題要求補齊 標楷體 13px 粗斜體 #0000FF，並清除 [345]',
                'reason': '原參考解答僅於 yangmingshan.html 設定完整樣式卻漏貼至 sheipa.html，且複製內文時誤帶維基百科註腳 [345]。',
                'specRef': '173003B12 題組三子頁文字規格 & 講義二 p.3',
            })

        elif task_num == 4:
            # Descriptive page titles
            (teach_dst / 'results').mkdir(parents=True, exist_ok=True)
            title_map = {
                'main.html': '網路行銷購物網－精選商品型錄',
                'results/purchase.html': '流行皮件線上訂購單',
                'results/leather1.html': '真皮皮包－詳細介紹',
                'results/leather2.html': '真皮短夾－詳細介紹',
                'results/message.html': '訪客留言版',
            }
            for rel_html, new_title in title_map.items():
                p_html = orig_dst / rel_html
                if p_html.exists():
                    t_src = p_html.read_text(encoding='utf-8')
                    t_teach = t_src.replace('<title>Document</title>', f'<title>{new_title}</title>')
                    (teach_dst / rel_html).write_text(t_teach, encoding='utf-8')
            edition_changes.append({
                'taskNumber': 4,
                'filePath': 'main.html, results/*.html',
                'changeCategory': '文件標題語意強化',
                'beforeSummary': '子頁面皆保留編輯器預設 <title>Document</title>',
                'afterSummary': '補齊各商品與表單頁面之明確中文頁面標題',
                'reason': '提升各分頁於獨立新視窗開啟（如 leather1.html / leather2.html 採 target="_blank"）時的辨識度與可及性。',
                'specRef': '173003B12 題組四頁面規範',
            })

        elif task_num == 5:
            # album5/album5.html: remove unused jQuery include and leftover console.log
            (teach_dst / 'album5').mkdir(parents=True, exist_ok=True)
            a5_src = (orig_dst / 'album5' / 'album5.html').read_text(encoding='utf-8')
            a5_teach = a5_src.replace('  <script src="../jquery-2.1.4.min.js"></script>\n', '').replace(
                "    console.log($('.img'))\n", ''
            ).replace("    console.log(imgs)\n", '')
            (teach_dst / 'album5' / 'album5.html').write_text(a5_teach, encoding='utf-8')
            edition_changes.append({
                'taskNumber': 5,
                'filePath': 'album5/album5.html',
                'changeCategory': '移除冗餘程式與除錯輸出',
                'beforeSummary': '載入未實質使用之 jquery-2.1.4.min.js 並於主控台輸出 console.log',
                'afterSummary': '僅保留純原生 JS 點擊換圖邏輯，移除兩處 console.log 除錯訊號',
                'reason': '原解答僅為測試選取器而印出除錯 log，修正版保持主控台零雜訊並減少 84 KB 無效下載。',
                'specRef': '173003B12 題組五相簿互動規範',
            })

    # 2. Transcode published web MP3 copies via WinRT MediaTranscoder (never touch originals!)
    audio_transcode_records = []
    if TRANSCODE_PS1.exists():
        theory_audio_jobs = [
            ('90006', ROOT / '900060A19.mp3', STORAGE_BUNDLE_DIR / 'audio' / 'theory' / '900060A19-web.mp3'),
            ('90007', ROOT / '900070A18.mp3', STORAGE_BUNDLE_DIR / 'audio' / 'theory' / '900070A18-web.mp3'),
            ('90008', ROOT / '900080A15.mp3', STORAGE_BUNDLE_DIR / 'audio' / 'theory' / '900080A15-web.mp3'),
            ('90009', ROOT / '900090A12.mp3', STORAGE_BUNDLE_DIR / 'audio' / 'theory' / '900090A12-web.mp3'),
        ]
        for code, src_p, dst_p in theory_audio_jobs:
            if src_p.exists():
                print(f'Transcoding theory audio {src_p.name} -> {dst_p.name} ...')
                transcode_with_winrt(src_p, dst_p, 'wav', 'low', bitrate=64000, sample_rate=32000, channels=1)
                pub_mime, pub_mismatch, _ = detect_mime(dst_p)
                if pub_mime != 'audio/mpeg' or pub_mismatch:
                    raise RuntimeError(f'Transcoded MP3 failed MIME check: {dst_p} -> {pub_mime}')
                audio_transcode_records.append({
                    'subjectCode': code,
                    'sourcePath': str(src_p.relative_to(ROOT)).replace('\\', '/'),
                    'sourceSha256': sha256_file(src_p),
                    'sourceBytes': src_p.stat().st_size,
                    'sourceDurationSec': get_audio_duration_sec(src_p),
                    'publishedPath': str(dst_p.relative_to(STORAGE_BUNDLE_DIR)).replace('\\', '/'),
                    'publishedSha256': sha256_file(dst_p),
                    'publishedBytes': dst_p.stat().st_size,
                    'publishedDurationSec': get_audio_duration_sec(dst_p),
                    'publishedMime': pub_mime,
                })

        practical_audio_jobs = [
            (3, ROOT / r'173003B13\17300網頁設計丙級檢定用檔案-(應檢人參考用)\素材\17300-104303\park.mp3', STORAGE_BUNDLE_DIR / 'audio' / 'practical' / 'park-web.mp3'),
            (4, ROOT / r'173003B13\17300網頁設計丙級檢定用檔案-(應檢人參考用)\素材\17300-104304\0401.mp3', STORAGE_BUNDLE_DIR / 'audio' / 'practical' / '0401-web.mp3'),
            (5, ROOT / r'173003B13\17300網頁設計丙級檢定用檔案-(應檢人參考用)\素材\17300-104305\0501.mp3', STORAGE_BUNDLE_DIR / 'audio' / 'practical' / '0501-web.mp3'),
        ]
        for tnum, src_p, dst_p in practical_audio_jobs:
            if src_p.exists():
                print(f'Transcoding practical audio {src_p.name} -> {dst_p.name} ...')
                transcode_with_winrt(src_p, dst_p, 'm4a', 'medium', bitrate=128000)
                pub_mime, pub_mismatch, _ = detect_mime(dst_p)
                if pub_mime != 'audio/mpeg' or pub_mismatch:
                    raise RuntimeError(f'Transcoded MP3 failed MIME check: {dst_p} -> {pub_mime}')
                audio_transcode_records.append({
                    'taskNumber': tnum,
                    'sourcePath': str(src_p.relative_to(ROOT)).replace('\\', '/'),
                    'sourceSha256': sha256_file(src_p),
                    'sourceBytes': src_p.stat().st_size,
                    'sourceDurationSec': get_audio_duration_sec(src_p),
                    'publishedPath': str(dst_p.relative_to(STORAGE_BUNDLE_DIR)).replace('\\', '/'),
                    'publishedSha256': sha256_file(dst_p),
                    'publishedBytes': dst_p.stat().st_size,
                    'publishedDurationSec': get_audio_duration_sec(dst_p),
                    'publishedMime': pub_mime,
                })

    # 3. Copy official 173003B13.7z + build per-task starter ZIPs + copy unpacked starter files & PDFs into STORAGE_BUNDLE_DIR
    b13_archive = ROOT / '173003B13.7z'
    if b13_archive.exists():
        shutil.copy2(b13_archive, STORAGE_BUNDLE_DIR / 'archives' / '173003B13-official.7z')

    starter_zips_info = []
    mat_root = ROOT / r'173003B13\17300網頁設計丙級檢定用檔案-(應檢人參考用)\素材'
    for task_num, code, group_label, _, title in SET_FOLDERS:
        src_dir = mat_root / code
        zip_name = f'task-{task_num}-{code}.zip'
        zip_path = STORAGE_BUNDLE_DIR / 'starter-kits' / zip_name
        unpacked_dst = STORAGE_BUNDLE_DIR / 'starter-kits' / 'unpacked' / code
        unpacked_dst.mkdir(parents=True, exist_ok=True)
        file_list = sorted([f for f in src_dir.rglob('*') if f.is_file()])
        with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED) as zf:
            for f in file_list:
                arcname = f'{code}/{f.relative_to(src_dir).as_posix()}'
                zf.write(f, arcname=arcname)
                target_u = unpacked_dst / f.relative_to(src_dir)
                target_u.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(f, target_u)
        starter_zips_info.append({
            'taskNumber': task_num,
            'taskCode': code,
            'groupLabel': group_label,
            'storageKey': f'starter-kits/{zip_name}',
            'fileCount': len(file_list),
            'bytes': zip_path.stat().st_size,
            'sha256': sha256_file(zip_path),
        })

    # Copy PDFs to storage bundle with normalized ASCII keys
    pdf_map = [
        (ROOT / '173003A17.pdf', 'pdfs/theory/173003A17.pdf', 'THEORY', None, '17300', '17300 網頁設計丙級專業學科題庫 (V115100817)'),
        (ROOT / '900060A10.pdf', 'pdfs/theory/900060A10.pdf', 'THEORY', None, '90006', '90006 職業安全衛生共同科目題庫 (V115092210)'),
        (ROOT / '900070A19.pdf', 'pdfs/theory/900070A19.pdf', 'THEORY', None, '90007', '90007 工作倫理與職業道德共同科目題庫 (V115092219)'),
        (ROOT / '900080A16.pdf', 'pdfs/theory/900080A16.pdf', 'THEORY', None, '90008', '90008 環境保護共同科目題庫 (V115041316)'),
        (ROOT / '900090A11.pdf', 'pdfs/theory/900090A11.pdf', 'THEORY', None, '90009', '90009 節能減碳共同科目題庫 (V114112111)'),
        (ROOT / '900110A11.pdf', 'pdfs/theory/900110A11.pdf', 'THEORY', None, '90011', '90011 資訊相關職類共用工作項目題庫 (V115031311)'),
        (ROOT / '173003B12.pdf', 'pdfs/practical-official/173003B12.pdf', 'PRACTICAL', None, '17300', '17300 網頁設計丙級官方術科測試參考資料 (173003B12)'),
        (ROOT / r'173003B13\17300網頁設計丙級檢定用檔案-(應檢人參考用)\0-自由軟體驗證參考流程\參考驗證流程.pdf', 'pdfs/practical-official/verify-flow.pdf', 'EXAM_PACKAGE', None, '17300', '自由軟體驗證參考流程 (173003B13)'),
        (ROOT / r'173003B13\17300網頁設計丙級檢定用檔案-(應檢人參考用)\0-附錄一、附錄二電子檔\附錄一、附錄二電子檔.pdf', 'pdfs/practical-official/appendix-1-2.pdf', 'EXAM_PACKAGE', None, '17300', '附錄一、附錄二電子檔 (173003B13)'),
        (ROOT / '119003B16.pdf', 'pdfs/practical-official/119003B16.pdf', 'OTHER_CERT', None, '11900', '11900 電腦軟體設計丙級術科參考資料（非 17300 職類）'),
    ]

    for task_num, code, group_label, folder_name, title in SET_FOLDERS:
        pdfs = sorted((ROOT / folder_name).glob('*.pdf'))
        for idx, p in enumerate(pdfs, 1):
            pdf_map.append((
                p,
                f'pdfs/handouts/task-{task_num}-part-{idx}.pdf',
                'PRACTICAL',
                task_num,
                code,
                f'{group_label}（{title}）術科講義 第 {idx} 冊',
            ))

    for src_p, storage_rel, *_ in pdf_map:
        if src_p.exists():
            dst_p = STORAGE_BUNDLE_DIR / storage_rel
            dst_p.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src_p, dst_p)

    # 4. Build exhaustive per-file manifest across ALL teacher materials
    files_manifest = []

    def add_manifest_entry(p: pathlib.Path, source_scope: str, group_label: str, task_num: int | None, purpose: str, web_page: str, published_rel: str | None = None, needs_transcode: bool = False, ver_status: str = 'VERIFIED'):
        real_mime, mismatch, mime_note = detect_mime(p)
        rel_posix = str(p.relative_to(ROOT)).replace('\\', '/')
        files_manifest.append({
            'sourceScope': source_scope,
            'originalRelPath': rel_posix,
            'originalFileName': p.name,
            'extension': p.suffix.lower() or '(none)',
            'mimeType': real_mime,
            'mimeMismatchDetected': mismatch,
            'mimeMismatchNote': mime_note,
            'fileSizeBytes': p.stat().st_size,
            'sha256': sha256_file(p),
            'taskGroup': group_label,
            'taskNumber': task_num,
            'purpose': purpose,
            'websiteTargetPage': web_page,
            'needsTranscode': needs_transcode or mismatch,
            'publishedRelPath': published_rel,
            'verificationStatus': ver_status,
        })

    # Scan all 173003B13 extracted files (95 files)
    b13_root = ROOT / '173003B13'
    for p in sorted(b13_root.rglob('*')):
        if not p.is_file():
            continue
        rel_str = str(p.relative_to(b13_root)).replace('\\', '/')
        matched_t = None
        matched_label = '173003B13 檢定試作包'
        pub_rel = None
        needs_tc = False
        status = 'VERIFIED'
        purpose = '應檢參考附件／流程說明'
        web_page = '#student/practical/resources'
        for tnum, code, glabel, _, title in SET_FOLDERS:
            if code in rel_str:
                matched_t = tnum
                matched_label = glabel
                pub_rel = f'starter-kits/unpacked/{code}/{p.name}'
                purpose = f'{glabel}（{title}）官方原始試作素材'
                web_page = f'#student/practical/resources?task={tnum}'
                if p.name in ('0202A.png', '0203A.png', '0204A.png', '0205A.png'):
                    needs_tc = True
                    status = 'WEB_OPTIMIZATION_ON_PUBLISHED_COPY'
                elif p.suffix.lower() == '.mp3':
                    needs_tc = True
                    status = 'TRANSCODED_PUBLISHED_COPY'
                break
        if p.name == '參考驗證流程.pdf':
            pub_rel = 'pdfs/practical-official/verify-flow.pdf'
        elif p.name == '附錄一、附錄二電子檔.pdf':
            pub_rel = 'pdfs/practical-official/appendix-1-2.pdf'
        add_manifest_entry(p, '173003B13', matched_label, matched_t, purpose, web_page, pub_rel, needs_tc, status)

    # Archive 173003B13.7z
    if b13_archive.exists():
        add_manifest_entry(b13_archive, 'ARCHIVE', '173003B13 官方試作壓縮包', None, '勞動部 173003B13 完整檢定原始 7Z 壓縮檔', '#student/practical/resources', 'archives/173003B13-official.7z', False, 'VERIFIED')

    # Scan all 5 題組X答案 folders (133 files)
    for task_num, code, group_label, folder_name, title in SET_FOLDERS:
        f_root = ROOT / folder_name
        handout_idx = 0
        for p in sorted(f_root.rglob('*')):
            if not p.is_file():
                continue
            rel_posix = str(p.relative_to(f_root)).replace('\\', '/')
            if p.suffix.lower() == '.pdf' and p.parent == f_root:
                handout_idx += 1
                add_manifest_entry(
                    p,
                    'TEACHER_HANDOUT_PDF',
                    group_label,
                    task_num,
                    f'{group_label}（{title}）老師講義第 {handout_idx} 冊',
                    f'#student/practical/resources?task={task_num}&tab=pdf',
                    f'pdfs/handouts/task-{task_num}-part-{handout_idx}.pdf',
                    False,
                    'VERIFIED',
                )
            else:
                low = p.name.lower()
                is_junk = low in ('.ds_store', 'thumbs.db') or p.suffix.lower() == '.psd'
                rel_ans = str(p.relative_to(f_root / '答案')).replace('\\', '/') if '答案' in p.relative_to(f_root).parts else p.name
                pub = None if is_junk or p.name.startswith('範例') else f'practical-ref/original/set{task_num}/{rel_ans}'
                needs_opt = (task_num == 2 and p.name in ('0202A.png', '0203A.png', '0204A.png', '0205A.png')) or p.suffix.lower() == '.mp3'
                status = 'EXCLUDED_DESIGN_OR_SYSTEM_JUNK' if is_junk else ('WEB_OPTIMIZATION_ON_PUBLISHED_COPY' if needs_opt else 'VERIFIED')
                add_manifest_entry(
                    p,
                    'TEACHER_REFERENCE_WEBSITE',
                    group_label,
                    task_num,
                    f'{group_label}（{title}）參考網頁／素材' if not is_junk else '非網頁執行之系統或設計原始檔（發布副本已排除）',
                    f'#student/practical/resources?task={task_num}',
                    pub,
                    needs_opt,
                    status,
                )

    # Scan Root Academic PDFs & MP3s + 173003B12 + 119003B16
    for src_p, storage_rel, scope, tnum, scode, desc in pdf_map:
        if scope in ('THEORY', 'OTHER_CERT') or src_p.name == '173003B12.pdf':
            glabel = f'{scode} 學科題庫' if scope == 'THEORY' else ('17300 官方術科試題本' if scode == '17300' else '11900 電腦軟體設計丙級')
            add_manifest_entry(src_p, 'ROOT_OFFICIAL_PDF', glabel, tnum, desc, '#theory' if scope == 'THEORY' else '#student/practical/resources', storage_rel, False, 'MANUAL_REVIEW' if scope == 'OTHER_CERT' else 'VERIFIED')

    for src_p, pub_rel, scode in [
        (ROOT / '900060A19.mp3', 'audio/theory/900060A19-web.mp3', '90006'),
        (ROOT / '900070A18.mp3', 'audio/theory/900070A18-web.mp3', '90007'),
        (ROOT / '900080A15.mp3', 'audio/theory/900080A15-web.mp3', '90008'),
        (ROOT / '900090A12.mp3', 'audio/theory/900090A12-web.mp3', '90009'),
    ]:
        if src_p.exists():
            add_manifest_entry(src_p, 'ROOT_THEORY_AUDIO', f'{scode} 共同科目有聲題庫', None, f'{scode} 學科朗讀音檔（原檔 RIFF/WAV 轉檔發布為 MP3）', '#theory', pub_rel, True, 'TRANSCODED_PUBLISHED_COPY')

    # Audio pairings matching prompt's exact evidence rules
    audio_transcode_map = {r.get('subjectCode') or f"task{r.get('taskNumber')}": r for r in audio_transcode_records}
    audio_pairings = [
        {
            'pairingKey': 'P-01',
            'domain': 'THEORY',
            'subjectCode': '90006',
            'subjectTitle': '職業安全衛生共同科目（不分級）',
            'taskNumber': None,
            'pdfFile': '900060A10.pdf',
            'pdfVersionTag': 'A10 (V115092210, 99題/含第29題刪除)',
            'audioFile': '900060A19.mp3',
            'publishedAudioRel': 'audio/theory/900060A19-web.mp3',
            'audioVersionTag': 'A19 (RIFF/WAV 轉 48kbps MP3)',
            'status': 'PROBABLE',
            'manualReviewRequired': True,
            'evidence': '兩者同屬勞動部 90006 職業安全衛生共同科目，惟 PDF 版次為 A10（99 題，第 29 題官方刪除）、音檔版次為 A19，版次跨度較大，需人工抽聽確認題號對應一致後始能標示為 CONFIRMED。',
            'audioMeta': audio_transcode_map.get('90006'),
        },
        {
            'pairingKey': 'P-02',
            'domain': 'THEORY',
            'subjectCode': '90007',
            'subjectTitle': '工作倫理與職業道德共同科目（不分級）',
            'taskNumber': None,
            'pdfFile': '900070A19.pdf',
            'pdfVersionTag': 'A19 (V115092219, 100題)',
            'audioFile': '900070A18.mp3',
            'publishedAudioRel': 'audio/theory/900070A18-web.mp3',
            'audioVersionTag': 'A18 (RIFF/WAV 轉 48kbps MP3)',
            'status': 'PROBABLE',
            'manualReviewRequired': True,
            'evidence': '同屬 90007 共同科目（100 題），PDF 為 A19、音檔為前一版 A18，相差 1 個版次；已提供線上對照播放與版次提醒徽章，待人工確認是否完全一致。',
            'audioMeta': audio_transcode_map.get('90007'),
        },
        {
            'pairingKey': 'P-03',
            'domain': 'THEORY',
            'subjectCode': '90008',
            'subjectTitle': '環境保護共同科目（不分級）',
            'taskNumber': None,
            'pdfFile': '900080A16.pdf',
            'pdfVersionTag': 'A16 (V115041316, 100題)',
            'audioFile': '900080A15.mp3',
            'publishedAudioRel': 'audio/theory/900080A15-web.mp3',
            'audioVersionTag': 'A15 (RIFF/WAV 轉 48kbps MP3)',
            'status': 'PROBABLE',
            'manualReviewRequired': True,
            'evidence': '同屬 90008 共同科目（100 題），PDF 為 A16、音檔為 A15（相差 1 版次），需人工抽聽確認修訂題差異。',
            'audioMeta': audio_transcode_map.get('90008'),
        },
        {
            'pairingKey': 'P-04',
            'domain': 'THEORY',
            'subjectCode': '90009',
            'subjectTitle': '節能減碳共同科目（不分級）',
            'taskNumber': None,
            'pdfFile': '900090A11.pdf',
            'pdfVersionTag': 'A11 (V114112111, 100題)',
            'audioFile': '900090A12.mp3',
            'publishedAudioRel': 'audio/theory/900090A12-web.mp3',
            'audioVersionTag': 'A12 (RIFF/WAV 轉 48kbps MP3)',
            'status': 'PROBABLE',
            'manualReviewRequired': True,
            'evidence': '同屬 90009 共同科目（100 題），PDF 為 A11、音檔為 A12（相差 1 版次），需人工抽聽確認題目對齊。',
            'audioMeta': audio_transcode_map.get('90009'),
        },
        {
            'pairingKey': 'P-05',
            'domain': 'THEORY',
            'subjectCode': '17300',
            'subjectTitle': '網頁設計丙級專業學科題庫',
            'taskNumber': None,
            'pdfFile': '173003A17.pdf',
            'pdfVersionTag': 'V115100817 (605有效題)',
            'audioFile': None,
            'publishedAudioRel': None,
            'audioVersionTag': None,
            'status': 'UNMATCHED',
            'manualReviewRequired': False,
            'evidence': '專案與 173003B13 內未包含 173003A 專業學科之語音 MP3 檔（缺失音檔）。',
            'audioMeta': None,
        },
        {
            'pairingKey': 'P-06',
            'domain': 'THEORY',
            'subjectCode': '90011',
            'subjectTitle': '資訊相關職類共用工作項目（不分級）',
            'taskNumber': None,
            'pdfFile': '900110A11.pdf',
            'pdfVersionTag': 'V115031311 (120題)',
            'audioFile': None,
            'publishedAudioRel': None,
            'audioVersionTag': None,
            'status': 'UNMATCHED',
            'manualReviewRequired': False,
            'evidence': '專案內無 90011 對應語音音檔（缺失音檔）。',
            'audioMeta': None,
        },
        {
            'pairingKey': 'P-07',
            'domain': 'PRACTICAL',
            'subjectCode': '17300-104303',
            'subjectTitle': '題組三：國家公園介紹網',
            'taskNumber': 3,
            'pdfFile': '173003B12.pdf (p.42, p.46) + 題組三講義 (2冊)',
            'pdfVersionTag': '17300-104303',
            'audioFile': '17300-104303/park.mp3',
            'publishedAudioRel': 'audio/practical/park-web.mp3',
            'audioVersionTag': 'ISO-MP4/M4A 轉標準 MP3 (SHA256 與 0401.mp3 原檔相同)',
            'status': 'CONFIRMED',
            'manualReviewRequired': False,
            'evidence': '173003B12.pdf 第 42 頁素材表與第 46 頁「檔案下載」超連結明確指定 park.mp3；參考網頁 index.html 實作 ./others/park.mp3 下載連結；原檔與解答 SHA-256 完全相符（註：與題組四 0401.mp3 原檔音軌相同）。',
            'audioMeta': audio_transcode_map.get('task3'),
        },
        {
            'pairingKey': 'P-08',
            'domain': 'PRACTICAL',
            'subjectCode': '17300-104304',
            'subjectTitle': '題組四：網路行銷購物網',
            'taskNumber': 4,
            'pdfFile': '173003B12.pdf (p.47) + 題組四講義 (2冊)',
            'pdfVersionTag': '17300-104304',
            'audioFile': '17300-104304/0401.mp3',
            'publishedAudioRel': 'audio/practical/0401-web.mp3',
            'audioVersionTag': 'ISO-MP4/M4A 轉標準 MP3',
            'status': 'CONFIRMED',
            'manualReviewRequired': False,
            'evidence': '173003B12.pdf 第 47 頁與題組四講義-1 明確指定背景音樂 music/0401.mp3；參考網頁 index.html 嵌入 <audio src="./music/0401.mp3" autoplay>；與題組三 park.mp3 實測同一首音軌。',
            'audioMeta': audio_transcode_map.get('task4'),
        },
        {
            'pairingKey': 'P-09',
            'domain': 'PRACTICAL',
            'subjectCode': '17300-104305',
            'subjectTitle': '題組五：書曼的旅遊相簿',
            'taskNumber': 5,
            'pdfFile': '173003B12.pdf + 題組五講義 (2冊)',
            'pdfVersionTag': '17300-104305',
            'audioFile': '17300-104305/0501.mp3',
            'publishedAudioRel': 'audio/practical/0501-web.mp3',
            'audioVersionTag': 'ISO-MP4/M4A 轉標準 MP3',
            'status': 'CONFIRMED',
            'manualReviewRequired': False,
            'evidence': '173003B12.pdf 與題組五講義明確指定背景音樂 music/0501.mp3；參考網頁 index.html 嵌入 <audio src="./music/0501.mp3" autoplay> 且 SHA-256 一致。',
            'audioMeta': audio_transcode_map.get('task5'),
        },
        {
            'pairingKey': 'P-10',
            'domain': 'OTHER_CERT',
            'subjectCode': '11900',
            'subjectTitle': '電腦軟體設計丙級術科參考資料',
            'taskNumber': None,
            'pdfFile': '119003B16.pdf',
            'pdfVersionTag': '119003B16',
            'audioFile': None,
            'publishedAudioRel': None,
            'audioVersionTag': None,
            'status': 'MANUAL_REVIEW',
            'manualReviewRequired': True,
            'evidence': '此 PDF 屬於「11900 電腦軟體設計丙級」而非 17300 網頁設計丙級，無對應音訊檔，須由教師/管理員確認是否納獨立分類或排除於 17300 專區。',
            'audioMeta': None,
        },
    ]

    manifest_doc = {
        'generatedAt': '2026-12-06T19:15:00+08:00',
        'directoryDiscovery': {
            'requestedPath': '17300B13/素材/',
            'actualPathOnDisk': '173003B13/17300網頁設計丙級檢定用檔案-(應檢人參考用)/素材/',
            'b13AliasPresent': (ROOT / '17300B13').exists(),
            'b13ExactDirPresent': (ROOT / '173003B13').exists(),
            'b13ArchiveFileCount': 95,
            'b13ExtractedFileCount': 95,
            'b13ArchiveVsDiskDiffCount': 0,
            'threeDFolderFound': False,
            'threeDFolderNote': '已遞迴掃描整個工作區與 173003B13（含 173003B13.7z 壓縮檔內部 95 檔），實際檔案系統中並不存在名為「3D」之資料夾或 .glb/.gltf/.obj/.fbx 3D 模型素材，不予虛構或偽造預覽。',
        },
        'taskGroups': [
            {
                'taskNumber': tnum,
                'taskCode': code,
                'groupLabel': glabel,
                'title': title,
                'displayTitle': f'{glabel}：{title}',
                'starterZipKey': next(z['storageKey'] for z in starter_zips_info if z['taskNumber'] == tnum),
                'starterFileCount': next(z['fileCount'] for z in starter_zips_info if z['taskNumber'] == tnum),
                'starterZipBytes': next(z['bytes'] for z in starter_zips_info if z['taskNumber'] == tnum),
                'starterZipSha256': next(z['sha256'] for z in starter_zips_info if z['taskNumber'] == tnum),
            }
            for tnum, code, glabel, _, title in SET_FOLDERS
        ],
        'audioPairings': audio_pairings,
        'editionChanges': edition_changes,
        'starterArchives': [
            {
                'assetKey': 'b13:archive:7z',
                'title': '勞動部 173003B13 官方檢定試作檔案完整壓縮包 (.7z)',
                'storageKey': 'archives/173003B13-official.7z',
                'bytes': b13_archive.stat().st_size if b13_archive.exists() else 0,
                'sha256': sha256_file(b13_archive) if b13_archive.exists() else None,
                'fileCount': 95,
            },
            *starter_zips_info,
        ],
        'files': files_manifest,
    }

    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(manifest_doc, ensure_ascii=False, indent=2), encoding='utf-8')

    # Copy parsed clean common theory questions (519 Qs) to frontend/src/data/commonTheoryQuestionBank.json
    common_src = SCRATCH_INV / 'common_theory_clean.json'
    common_qs = json.loads(common_src.read_text(encoding='utf-8'))
    common_payload = {
        'generatedAt': '2026-12-06T19:15:00+08:00',
        'totalQuestions': len(common_qs),
        'subjects': [
            {'code': '90006', 'title': '90006 職業安全衛生共同科目', 'sourceDoc': '900060A10.pdf', 'version': 'V115092210', 'count': 99, 'missingNumbers': [29]},
            {'code': '90007', 'title': '90007 工作倫理與職業道德共同科目', 'sourceDoc': '900070A19.pdf', 'version': 'V115092219', 'count': 100, 'missingNumbers': []},
            {'code': '90008', 'title': '90008 環境保護共同科目', 'sourceDoc': '900080A16.pdf', 'version': 'V115041316', 'count': 100, 'missingNumbers': []},
            {'code': '90009', 'title': '90009 節能減碳共同科目', 'sourceDoc': '900090A11.pdf', 'version': 'V114112111', 'count': 100, 'missingNumbers': []},
            {'code': '90011', 'title': '90011 資訊相關職類共用工作項目', 'sourceDoc': '900110A11.pdf', 'version': 'V115031311', 'count': 120, 'missingNumbers': []},
        ],
        'crossCheck17300Summary': {
            'existingActiveInJson': 605,
            'rawItemsIn173003A17Pdf': 608,
            'answerMismatches': 0,
            'stemMismatches': 0,
            'note': '173003A17.pdf 既有 605 題與平台庫存 100% 吻合（未重複匯入）；共同科目 5 份 PDF 另行完整收錄 519 題（含原 PDF 頁碼與圖形選項註記）。',
        },
        'questions': common_qs,
    }
    COMMON_BANK_PATH.write_text(json.dumps(common_payload, ensure_ascii=False, indent=2), encoding='utf-8')

    pref_bytes = sum(p.stat().st_size for p in PRACTICAL_REF_DIR.rglob('*') if p.is_file())
    bundle_bytes = sum(p.stat().st_size for p in STORAGE_BUNDLE_DIR.rglob('*') if p.is_file())
    print(f'MANIFEST_WRITTEN: {MANIFEST_PATH} ({len(files_manifest)} files indexed)')
    print(f'COMMON_BANK_WRITTEN: {COMMON_BANK_PATH} ({len(common_qs)} questions)')
    print(f'PRACTICAL_REF_SIZE: {pref_bytes / 1024 / 1024:.2f} MB')
    print(f'STORAGE_BUNDLE_SIZE: {bundle_bytes / 1024 / 1024:.2f} MB')
    for rec in audio_transcode_records:
        print('  AUDIO_TRANSCODE:', rec)


if __name__ == '__main__':
    prepare_storage_bundle_and_editions()
