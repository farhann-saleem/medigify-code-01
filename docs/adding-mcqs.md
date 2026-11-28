# MCQs

## Day to day

Add, edit or delete MCQs in the editor site (database.medigify.com, separate repo). It writes straight to the `questions` table, so changes show on medigify.com right away. Deletes are soft (`deleted_at`) and can be restored there.

Every MCQ has a permanent number (`qno`, shown as #1234) and an id `q01234`. New MCQs continue from the highest number.

## Structure

The tree is Year > Block > Module > Subject > Topic > Sub-Topic, stored in the `taxonomy` table (migration 007). On a question:

| Column | Example |
|---|---|
| `academic_year` | `1` |
| `block` | `Block 2` |
| `module` | `Module 03: Musculoskeletal & Locomotion-I` (also the purchase key in `profiles.purchased_modules`) |
| `subject` | `Embryology` |
| `topic` | `Development of the Limbs` |
| `sub_topic` | `Limb Bud Formation and Patterning`, or empty = General |
| `explanation` | `{a..e}`: the correct letter holds the explanation, the others say why they're wrong |

Module names are the purchase key: never rename one without a migration that also renames it in `profiles` and `purchases`.

## Bulk import from the tagged .docx files

The source files sit in `updated-database/` (kept out of git): `Organized/{Year}/{Block}/{Module}/{Subject}/*.docx`, `Organized/_index.csv` and the taxonomy CSV.

```bash
python3 scripts/import_mcqs.py
```

This parses every file and checks it against the taxonomy and the index (counts per topic, options, answer, tags), then writes `updated-database/mcqs.json`. It stops on any problem. To upload:

```bash
python3 scripts/import_mcqs.py --env frontend/.env.local
```

This upserts by id, so re-running updates in place. Ids follow taxonomy order, so only re-import onto a database whose MCQs came from the same files. After the import the editor site is the source of truth; a later re-import would overwrite edits made there.
