// 1. 初始化 PDF.js
var pdfjsLib = window['pdfjs-dist/build/pdf'];
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';

// 2. 文字提取函式
async function getPdfText(file) {
    var arrayBuffer = await file.arrayBuffer();
    var pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    var fullText = "";

    for (var i = 1; i <= pdf.numPages; i++) {
        var page = await pdf.getPage(i);
        var content = await page.getTextContent();

        var lastY = -1;
        var pageText = "";
        for (var j = 0; j < content.items.length; j++) {
            var item = content.items[j];
            if (lastY !== -1 && Math.abs(lastY - item.transform[5]) > 2) {
                pageText += "\n";
            }
            pageText += item.str;
            lastY = item.transform[5];
        }
        fullText += pageText + "\n\n--- 第 " + i + " 頁 ---\n\n";
    }
    return fullText;
}

// 3. 生成 Diff 表格
function createDiffHtml(oldText, newText) {
    var diff = Diff.diffLines(oldText, newText);
    var html = '<table class="diff-table">';

    diff.forEach(function (part) {
        var typeClass = part.added ? 'diff-added' : (part.removed ? 'diff-removed' : '');
        var symbol = part.added ? '+' : (part.removed ? '-' : ' ');
        var safeText = part.value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        html += '<tr>';
        html += '<td class="diff-header">' + symbol + '</td>';
        html += '<td class="' + typeClass + '">' + safeText + '</td>';
        html += '</tr>';
    });

    html += '</table>';
    return html;
}

// 4. 設定按鈕事件 (等視窗載入後再執行)
window.onload = function () {
    var compareBtn = document.getElementById('compareBtn');
    var downloadBtn = document.getElementById('downloadBtn');

    if (compareBtn) {
        compareBtn.onclick = async function () {
            var f1 = document.getElementById('file1').files[0];
            var f2 = document.getElementById('file2').files[0];
            var f3 = document.getElementById('file3').files[0];
            var res = document.getElementById('resultArea');
            var load = document.getElementById('loading');

            if (!f1 || !f2) { alert("請至少選擇基準文件與修改版 A"); return; }

            compareBtn.disabled = true;
            load.style.display = 'block';
            res.innerHTML = '';
            downloadBtn.style.display = 'none';

            try {
                var t1 = await getPdfText(f1);
                var t2 = await getPdfText(f2);

                var out = '<div class="compare-title">報告 A：' + f1.name + ' vs ' + f2.name + '</div>';
                out += createDiffHtml(t1, t2);

                if (f3) {
                    var t3 = await getPdfText(f3);
                    out += '<div class="compare-title">報告 B：' + f1.name + ' vs ' + f3.name + '</div>';
                    out += createDiffHtml(t1, t3);
                }

                res.innerHTML = out;
                downloadBtn.style.display = 'inline-block';
            } catch (e) {
                alert("錯誤：" + e.message);
            } finally {
                compareBtn.disabled = false;
                load.style.display = 'none';
            }
        };
    }

    if (downloadBtn) {
        downloadBtn.onclick = function () {
            var styleStr = document.getElementsByTagName('style')[0].innerHTML;
            var bodyStr = document.getElementById('resultArea').innerHTML;

            var head = '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>' + styleStr + '</style></head>';
            var body = '<body><div class="container"><h1>PDF 比對報告</h1>' + bodyStr + '</div></body></html>';

            var blob = new Blob([head + body], { type: 'text/html' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = "report.html";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        };
    }
};