# Development instructions — kinmu.sakusei

- The primary application is a **static GitHub Pages** web app for iPhone, with no server-side upload of schedules.
- Keep the existing page URL and entrypoint `index.html`. Classic scripts are loaded in this order: `file-handler`, `pdf-reader`, `app`, `excel-writer`, `update-button`. Do not reorder without checking shared globals.
- `css/`: appearance. `js/file-handler.js`: PDF import, clipboard, PWA and IndexedDB. `js/pdf-reader.js`: text/calendar/red-color detection. `js/app.js`: UI and daily review. `js/excel-writer.js`: XLSX XML patching, layout, sum and save. `js/update-button.js`: reload/update button.
- `main.py` and `requirements.txt` are a legacy command-line alternative, **not** used by GitHub Pages; avoid changing them inadvertently.
- Do not commit workplace schedules, employee names beyond existing UI defaults, personal IDs, output files, or private template workbooks. The public repository must contain code and public assets only.
- Preserve the supplied template's display, A4 portrait printing, date-name transfer, day-by-day manual correction and total count.
- Run `node --check js/*.js` (or loop through files) and `node --test tests/*.test.mjs`. Verify PDF extraction and XLSX output on a real iPhone when changing parse or workbook code; static tests are not a substitute.
- Test edge cases: month boundaries, red text in adjacent dates, 28/29/30/31 day months, blank cells, empty clipboard, worksheet prefixes and Excel recovery warning.
- Make small commits and keep an easy rollback route. Prior monolithic version: `backup-20261227-before-refactor`.
