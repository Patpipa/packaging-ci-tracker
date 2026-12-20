# SkidTrack tests

Runs the whole skid flow in a headless browser with a fake Firebase (never touches real data):
new skid, add/edit lines, final check, lock (v1), unlock + edit (v2 with change history),
file names, multi-page sheets, delete rules, printing, warehouse bays and picking,
full skids, Rebox/Rework tags, the material handler and the end-of-shift summary PDF.

```
node skidtrack/tests/run.js
```
