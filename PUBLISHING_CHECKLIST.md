# Public Release Checklist

- [ ] Confirm the repository is intended to be public. GitHub Pages is publicly accessible unless repository and plan settings restrict it.
- [ ] Confirm you own or are allowed to publish the workbook-derived wording, generated seed data and PWA icon.
- [ ] Review `src/data/seed/` for personal names, phone numbers, locations or links that should not be public.
- [ ] Review the medical, legal, employment and commercial prompts; update or remove information that is no longer accurate.
- [x] Repository licence added: [LICENSE](LICENSE).
- [ ] Keep `workbook/`, `build_documents/` and `outputs/` ignored unless you explicitly intend to publish them.
- [ ] Enable **GitHub Actions** as the Pages publishing source in repository settings.
- [ ] Run `npm run typecheck`, `npm run lint` and `npm run build` before the first push.
- [ ] Test the deployed site on a phone, including install, offline reload and a refresh while on Planner or Lijsten.
