## Page 6: About (`/settings/about`)

Panel: `AboutSettingsPanel`, `S/SettingsPanels.tsx:2528-2617`.

### Section "App" (id `about`)

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Organization | This environment is managed by ${{ organization }}. Some settings and features follow its policy. | Button "Get help" when the policy has a support URL. | none | no | ST-13 | Out (map) | Reject | `S/SettingsPanels.tsx:2539-2557` |
| Version, with the version number and a "Copy version" button | "Current version of the application." or "Update available." | Desktop: a button with the text "Check for Updates", "Checking…", "Downloading…", "Download", "Install" or "Up to Date". Browser: no control. | none | no | none for the version. ST-14b for the button. | Later for the button | Add the version and its copy button: an About page needs them. Defer the update button. | `S/SettingsPanels.tsx:182-376`, `S/AboutVersionTitle.tsx:9-53` |
| Update track | Desktop: "Switches this app and every connected machine whose database the target release supports." Hosted app: "Switches the hosted app release channel." | Select. Desktop: "Stable", "Nightly". Hosted app: "Latest", "Nightly". A button "Review" shows in one state. | none read (an update channel of the app) | no | ST-14b | Later | Defer | `S/SettingsPanels.tsx:378-486` |
| t3 command | Not installed: "Run T3 Code's CLI as `t3` from any terminal." Installed: "Installed at ${{ path }}. Open a new terminal to use it." Other states below. | Button "Install" or "Remove". Button "Add to PATH" in one state. | none (a desktop action) | no | ST-29 | In | Add | `S/CliCommandSettingsRow.tsx:56-110`, `S/SettingsPanels.tsx:482` |
| Mobile app | Connect to your server from your phone or tablet. | A popover button with a QR code for each store ("iPhone and iPad", and Android), the text "Scan with your phone camera.", and "Open ${store}". | none | no | RM-13 | Out (map) | Reject | `S/MobileAppSettingsRow.tsx:25-73` |
| Welcome page | See your agents, import projects, and set up your phone. | Button "Open". It goes to `/welcome`. | none | no | PS-02 | In | Add | `S/SettingsPanels.tsx:2570-2580` |

- Conditional rows: "Organization" needs a managed policy. "Update track" needs a release channel build (`releaseChannelOnly`). "t3 command" needs the desktop app (`desktopOnly`) and a platform that supports it. "Welcome page" needs a primary environment.
- More states of "t3 command" (`S/CliCommandSettingsRow.tsx:62-84`): "Another t3 at ${{ path }} runs first in a new terminal. Remove it to use T3 Code's.", "Installed at ${{ path }} and added to PATH in ${{ file }}. Open a new terminal to use it.", "Installed at ${{ path }}, which is not on your PATH yet.", "Installed at ${{ path }}, which is not on your PATH yet. Add its folder to your PATH to run `t3`." Error titles: "Could not install t3", "Could not remove t3", "Could not add t3 to PATH", with the text "Something went wrong."
- Version toasts: "Could not check for updates", "Could not install update", "Could not confirm update", "Automatic updates are not available in this build."
- Cogwork change: ST-29. The command is `cogwork`.
- Cogwork change: mobile is out of scope. The words "and set up your phone" of the Welcome row go.

### Section "Legal" (id `legal`)

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Privacy policy | How we handle your data, including the pseudonymous product usage data T3 Code collects. (With a managed policy that turns telemetry off: "How we handle your data. ${{ telemetryOff }}") | Button "View policy". It opens a web link. | none | no | none (near ST-17) | Later | Defer. Telemetry is out of scope, and the text is about telemetry. | `S/SettingsPanels.tsx:2584-2600` |
| Open source licenses | Notices for dependencies, assets, and optional tools used by T3 Code. | Button "View licenses". It goes to `/settings/open-source-licenses`. | none | no | XX-6 | Later | Defer | `S/SettingsPanels.tsx:2601-2613` |

---
