<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Preview SJ {{ $note->dn_number }}</title>
    <style>
        * { box-sizing: border-box; }
        html, body {
            margin: 0;
            height: 100%;
            background: #0f172a;
            color: #e2e8f0;
            font-family: "Segoe UI", Tahoma, sans-serif;
        }
        .bar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 12px;
            padding: 10px 16px;
            background: #1e293b;
            font-size: 13px;
        }
        .bar strong { font-size: 14px; }
        .stage {
            height: calc(100% - 42px);
            overflow: auto;
            background: #111827;
        }
        .stage img {
            display: block;
            max-width: 100%;
            margin: 0 auto;
        }
        .stage embed,
        .stage iframe {
            width: 100%;
            height: 100%;
            border: 0;
            background: #fff;
        }
        .empty {
            padding: 48px 16px;
            text-align: center;
            color: #94a3b8;
        }
    </style>
</head>
<body>
    <div class="bar">
        <strong>Preview SJ {{ $note->dn_number }}</strong>
        <span>Dokumen ditampilkan di tab ini, tidak diunduh.</span>
    </div>
    <div class="stage" id="stage">
        <p class="empty">Memuat preview…</p>
    </div>
    <script>
        (function () {
            const fileUrl = @json($fileUrl);
            const isImage = @json($isImage);
            const mime = @json($mime);
            const stage = document.getElementById('stage');

            function showError(message) {
                stage.innerHTML = '<p class="empty">' + message + '</p>';
            }

            fetch(fileUrl, { credentials: 'same-origin' })
                .then(function (res) {
                    if (!res.ok) throw new Error('Gagal memuat dokumen SJ.');
                    return res.blob();
                })
                .then(function (blob) {
                    const typed = blob.type && blob.type !== 'application/octet-stream'
                        ? blob
                        : new Blob([blob], { type: mime });
                    const url = URL.createObjectURL(typed);
                    stage.innerHTML = '';
                    if (isImage) {
                        const img = document.createElement('img');
                        img.alt = @json('SJ '.$note->dn_number);
                        img.src = url;
                        stage.appendChild(img);
                        return;
                    }
                    const embed = document.createElement('embed');
                    embed.type = mime;
                    embed.src = url;
                    embed.title = @json('SJ '.$note->dn_number);
                    stage.appendChild(embed);
                })
                .catch(function () {
                    showError('Preview gagal dimuat. Coba refresh tab ini.');
                });
        })();
    </script>
</body>
</html>
