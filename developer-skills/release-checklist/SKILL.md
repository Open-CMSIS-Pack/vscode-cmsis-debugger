---
name: release-checklist
description: Review readiness of an upcoming CMSIS Debugger extension release and verify a current-platform VSIX against its intended bundled tool versions.
---

# Release checklist

Start by asking for the extension version, full or pre-release status, and intended pyTS, pyOCD, ctrace, and arm-none-eabi-gdb versions. If not in Plan mode, ask for all inputs together; in Plan mode, ask individually and wait for each answer. Do not begin checks until all answers arrive. If a version is unchanged, determine its previous release version and state the assumption.

Review and report, without making changes unless requested or authorized:

- Confirm the extension version in `package.json` and `package-lock.json`, and the release channel implied by the packaging script.
- Compare `package.json` tool definitions with the intended versions. Check that release notes are consolidated into the upcoming `CHANGELOG.md` section, that tool versions and links match, and review the wording. Future release links may be unavailable; do not treat that alone as a blocker.
- Compare `TPIP.md` and `docs/third-party-licenses.json` against intended tools, `package.json`, and the relevant `package-lock.json` dependencies. Identify provisional versions and links.
- Check the actual local tool artifacts, not just the manifest: release pins do not establish the provenance of existing files in `tools/`.

If a requested tool release is unavailable, offer the applicable choices below. For arm-none-eabi-gdb, use an available fixed release or pause until the requested release is available; nightly is not supported.

- **Latest public:** Use the latest public release.
- **Nightly (pyTS, pyOCD, and ctrace only):** Use the nightly build and make provisional updates to documentation, `TPIP.md`, `docs/third-party-licenses.json`, and `CHANGELOG.md` based on the requested version.

Wait for the user's choice. For nightly, retain the nightly definition and report the actual nightly version and its difference from the requested version; recheck it after installation because it may change. Add future links as directed even if they cannot yet be resolved; identify them as provisional and do not exclude them from the Markdown link check, which should report failures until they resolve. Pause before packaging when a mismatch is discovered; proceed only when the user has accepted it. Download independent, confirmed release tools while waiting when practical.

Always perform a clean and install before packaging to detect implicit changes not yet reflected in the repository. Inspect their effects first: `npm run clean` removes local generated files, and `npm install` can trigger nightly tool downloads. Preserve existing local files and ensure installation does not silently replace selected release artifacts. Do not publish or send generated output to a network service without authorization.

After clean, install, and all updates, run `npm run tpip:report` before packaging.

Build and inspect a VSIX for the current OS and architecture. Use the normal final VSIX filename, even when writing to a different directory. Ensure the selected artifacts are the ones packaged, and run `npm run validate-tools -- --target <target> --vsix <file>` plus compare the actual version output with the requested versions. For GDB, distinguish the Arm toolchain distribution version from the internal GNU GDB version. Check the VSIX file list for unintended local files, including diagnostics and caches, and flag any sensitive content before publication.

Report discrepancies, exact packaged versions, validation results, unverified items, and suggested improvements in chat. Do not claim unavailable release links were verified, or that a nightly contains all future release changes merely because of its version.
