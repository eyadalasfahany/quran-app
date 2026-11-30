# 0102 — English tafsirs beside the Arabic ones

Date: 2026-11-30 · Status: accepted (developer, 30 Nov 2026) · Amends ADR 0015 (tafsir text is Arabic only). ADR 0014 (no Quran translations) is unchanged.

## Context

ADR 0015 kept only Arabic tafsirs: QF's English, Urdu, Bengali, Russian and Kurdish tafsirs became inactive rows, and their entries, packs and changes were deleted. The developer now wants English readers to have English tafsirs too (for example Ibn Kathir (Abridged), Ma'arif al-Qur'an and Tazkirul Quran, whatever QF's catalogue lists in English). These are tafsir works, not translations of the Quran, so ADR 0014 still holds.

## Decision

1. **Served tafsir languages are Arabic and English.** `config/quran.php` `tafsir_languages = ['arabic', 'english']`. Every other language stays inactive and unserved.
2. **Same pipeline.** English tafsirs use the existing tafsir group: QF Content Sync (v4 only), MySQL, packs, change feed, device `content.db`. The catalogue sync reactivates the English rows ADR 0015 deactivated; the changed resource filter re-bootstraps the group, so their entries refill from snapshots.
3. **Display.** In the tafsir view's chip row, the Arabic tafsirs come first, then a small label «التفسير بالإنجليزية» (English tafsir), then the English tafsir chips. The view title stays «التفسير». English text is shown left to right in the UI font (the panel already picks direction from the text). Same in the Arabic and English interfaces.
4. **Names.** English tafsirs show their QF English name in both interfaces (QF has no Arabic name for them).
5. **Credit and rights.** The source line names the author and QF, as for Arabic tafsirs. The developer accepted every English tafsir QF lists (30 Nov 2026).

## Consequences

- More tafsir packs on the server; each is downloaded only when chosen.
- An English tafsir chosen as the reader's tafsir also shows in the Reading-mode inline passage, as any tafsir does.
- Downloaded English tafsirs enter the on-device tafsir search index like Arabic ones.
- ADR 0015's header notes this amendment.
