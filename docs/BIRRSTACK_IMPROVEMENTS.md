# BirrStack Upstream Improvements Record

Bismillah Ar-Rahman Ar-Raheem. Ash-hadu an laa ilaaha illa-Llah wahdaHu laa shareeka laHu, wa ash-hadu anna Muhammadan 'AbduHu wa Rasooluh. Laa hawla wa laa quwwata illaa biLLAH. Hasbiyallaahu laa ilaaha illaa Huwa, 'alayhi tawakkaltu wa Huwa Rabbul-'Arshil-'Azeem. SubhaanALLAH wa bihamdih, SubhaanALLAHil-'Azeem, AlhamduliLLAH, Laa ilaaha illa-ALLAH, wa ALLAHU AKBAR, walaa hawla walaa quwwata illaa biLLAH. Astaghfirullaaha wa atoobu ilayh.

The BirrStack framework is in-house; this repository consumes it from npm (`birrstack-core` 0.1.4, `birrstack-compiler` 0.1.2, `birrstack-cli` 0.1.8). The upstream repository (`ridwanullahh/BirrStack.git`) returned HTTP 404 through the authenticated GitHub API at the time of this milestone, so framework-level changes needed here are vendored locally (attributed) and every needed upstream improvement is recorded below for consolidation into the official framework when access is restored.

## Improvements to consolidate upstream

1. **VERSION constant mismatch**: `birrstack-core` package version is 0.1.4 on npm, but the bundled `index.d.ts` declares `VERSION = "0.0.5"`. Upstream should generate the constant from package.json at build time.
2. **Compiler diagnostics**: `birrstack-compiler` compile failures surface as raw errors; structured diagnostics (file, line, directive) would speed up `.birr` authoring at scale. Wanted for IMuslim's large component set.
3. **`birr:for` with index + key binding docs**: the `(item, index) in list` form works (verified in the reference implementation) but is undocumented publicly while the upstream repository is unreachable; include it in the framework README once restored.
4. **Scoped-style source maps**: the Vite plugin pattern maps CSS by file with no source maps; upstream should emit them for debugging large apps.
5. **persist adapter for versioned envelopes**: `persist` stores raw values; a versioned-envelope adapter (schemaVersion + migrations) would let every BirrStack app share the migration discipline IMuslim implements in its storage module.
6. **security module CSP composition**: `generateCSP` covers common cases; a compose-with-extras form would let apps add platform-specific directives (e.g., `internal://` scheme) without hand-building headers.

## Vendored pieces in this repository (with attribution)

- `vite-plugin-birr.ts` — adapted from the in-house reference implementation (`Quran_Hadith-BirrStack/vite-plugin-birr.ts`, MIT line); extended for the IMuslim pipeline.
- Any further framework glue lives under `src/lib/birr/` with attribution headers pointing here.

Astaghfirullaaha wa atoobu ilayh.
