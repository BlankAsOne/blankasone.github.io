# Pre-push visual check

Setup: `install -m 755 tools/pre-push "$(git rev-parse --git-path hooks)/pre-push"`

Run from the repository root:

    python3 tools/visual-check.py

The script serves the current working tree locally and captures every HTML page, Home, Hall of Feats, and each feat modal at 1440x900 and 390x844. Radio and other HTML pages are discovered automatically. Screenshots and `report.json` go to the gitignored `visual-checks/` folder. Hall and modal views also have viewport screenshots, and modals include additional screenshots of their internally scrolling content.

The hook checks the exact committed files being pushed, so uncommitted assets cannot hide a missing published file. It blocks pushes on mobile overflow, console errors, failed requests, or broken internal links. For an emergency only:

    SKIP_VISUAL_CHECK=1 git push origin main

Dependencies on a new machine:

    python3 -m pip install playwright
    python3 -m playwright install chromium

If Playwright's bundled Chromium is absent, the checker uses installed Chromium or Google Chrome. `VISUAL_CHECK_CHROMIUM` can specify an executable. Reinstall the hook after changing `tools/pre-push`.
