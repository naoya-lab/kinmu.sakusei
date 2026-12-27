# 放射線取扱作業等手当・月次作成ツール

GitHub Pages（iPhone・Safari等）で、勤務表PDFから指定職員の勤務候補日を判定し、定型Excelへ「〇」と合計日数を入力するツールです。

**公開ページ:** https://naoya-lab.github.io/kinmu.sakusei/

## Web版の操作

1. 勤務表PDFを選ぶ。iPhoneのLINE WORKSから共有する場合は、ショートカットでPDFを端末内の `Shortcuts` フォルダに保存し、ページで選択する。
2. 対象職員名を入力し、「勤務日を解析」を押す。
3. 日別の結果と赤文字・休日区分の判定を確認し、必要なら〇を修正する。
4. 「確認内容でExcelを作成」を押す。月・名前・〇・合計日数の入力とA4縦・中央・1ページ印刷設定を行う。
5. 保存済みPDFの削除は「勤務表PDF削除」ショートカットを使う（必ず対象ファイルを確認する）。

PDFと生成したExcelは、原則としてブラウザ内で処理し、Webサーバーへアップロードしません。PDF.jsとJSZipの読み込みには通信が必要です。Safariでは共有先からPDFを自動注入できないため、ファイル選択が1回必要です。

定型Excelの自動読み込み先は `allowance_template_public.xlsx` です。配置されていない環境では画面から初回登録します。**公開前に、定型ファイルから個人情報や非公開の内部データが除去されていることを必ず確認してください。**

## ファイル構成

| パス | 役割 |
| --- | --- |
| `index.html` | Web版の画面・外部CSS/JSの参照 |
| `css/style.css` | 画面全般のデザイン |
| `css/update-button.css` | アップデート確認ボタン |
| `js/file-handler.js` | PDF選択・クリップボード・一時ファイル・IndexedDB |
| `js/pdf-reader.js` | 年月・職員行・赤文字・勤務区分の解析 |
| `js/app.js` | 日別一覧・修正・操作制御 |
| `js/excel-writer.js` | Excelの書き込み・合計・印刷設定・保存 |
| `js/update-button.js` | 画面更新の制御 |
| `manifest.webmanifest`, `sw.js` | PWA設定、対応環境用共有処理 |
| `tests/` | 構成の回帰テスト |
| `.github/workflows/static-checks.yml` | JavaScript構文・構成検査 |
| `main.py`, `requirements.txt` | 従来のPython CLI（Web版とは独立） |
| `AGENTS.md` | 開発・保守ルール |

## 開発・検査

JavaScript構文とファイル参照を確認します：

```bash
for file in js/*.js sw.js; do node --check "$file"; done
node --test tests/*.test.mjs
```

上記は静的チェックです。PDFの文字色判定や生成Excelの修復警告、実機での印刷表示までは保証しません。勤務表の様式が変わった場合は、実ファイルでの再検証が必要です。

## Python CLI（従来版）

```bash
pip install -r requirements.txt
python main.py "勤務表.pdf" "定型.xlsx" --name "対象者名"
```

Web版とPython CLIでは解析方式・機能が異なります。Python版は現状維持としており、Web版の新機能がすべて反映されているわけではありません。

## 情報管理

リポジトリは公開設定です。氏名を含む勤務表、元の部署用PDF、個人情報、勤務日CSV、生成Excelをコミットしないでください。実際の支給対象日は勤務表だけで確定せず、提出前に従事記録と照合してください。

**整理前のバックアップブランチ:** `backup-20261227-before-refactor`
