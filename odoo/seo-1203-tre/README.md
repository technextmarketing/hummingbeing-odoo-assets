# TRE Singapore (website 3) SEO / AEO / GEO fixes, 3 Dec 2026

Owner-approved plan ("Yes, apply all"). Source for what was written to Odoo db bhdasia:
- views/<id>.xml : new arch_db of each ir.ui.view (website 3 page views). Originals are backed up in Odoo
  as ir.attachment "SEO 3 Dec 2026 TRE backup — view <id> <key>.txt" (ids in the report / manifest).
- chatbot.js -> ir.attachment 1463 (loads events/facilitators data lazily on pages that no longer ship them)
- llms.txt, llms-full.txt -> public ir.attachments served at /llms.txt and /llms-full.txt (website 3)
- og/blog-<slug>.jpg -> 1200x630 share images cut from each post's own hero
Restore of the switched-off Simba 2027 content on /education: remove style="display:none" data-temp-off="simba-2dec2026"
and put each data-temp-off-href back into href.
