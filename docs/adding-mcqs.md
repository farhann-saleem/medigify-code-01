# Adding MCQs

Questions live as text files in `MCQss/` at the repo root (kept out of git) and are loaded into Supabase with `scripts/seed-mcqs.mjs`.

## Steps

1. Put the file in the right folder: `MCQss/{Easy|Moderate|Hard}/{Module}/{Subject}/{Topic}.txt`
   For example `MCQss/Easy/Cardiovascular Module/Physiology/Cardiac cycle.txt`.
2. Check it parses, without uploading:
   ```bash
   node scripts/seed-mcqs.mjs --dry-run
   ```
3. Upload to staging (keys from `frontend/.env.local`):
   ```bash
   node scripts/seed-mcqs.mjs
   ```
4. Upload to production with a production env file:
   ```bash
   node scripts/seed-mcqs.mjs --env path/to/prod.env
   ```

Re-running is safe: questions are upserted by ID, so edits update in place.

## File format

```
Question: Which artery supplies the SA node in most people?
Options:
a) Left circumflex
b) LAD
c) Right coronary artery
d) Posterior descending
Correct Option:
Ans. (C) Right coronary artery
Explanation: In about 60% of people the SA nodal artery arises from the right coronary artery.
Tags: Physiology, Cardiac conduction

Question: Next question...
```

| Field | Required | Notes |
|---|---|---|
| `Question:` | Yes | Can span several lines until `Options:` |
| `Options:` | Yes | a) to d), optional e) |
| `Correct Option:` | Yes | Label line only |
| `Ans.` | Yes | `Ans. (C)`, `Ans. (C) text` or the full option text |
| `Explanation:` | Yes | Same line or the next one |
| `Tags:` | No | Comma separated |

Subject and module names come from the folder names. The script prints a warning for any file it can't parse.
