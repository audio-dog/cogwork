# Settings pages catalog: Source control & issues, GitHub host

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Part of [Source control & issues](./settings-pages-catalog-source-control.md). That file says how to read the rows.

Terms. "Host": one GitHub server, such as `github.com` or a GitHub Enterprise address. "`gh`": the GitHub command line tool. "Login": one account that `gh` is signed in to on a host. "Active login": the login that `gh` uses by default on a host.

The order in which Cogwork picks a GitHub credential (GC-70): a token that the person saved here, then `GH_TOKEN` in the environment of the daemon, then the `gh` token of the login that the person picked here, or of the active login.

No value in this section is a setting in the Settings file. A Project selection changes nothing here.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                                  | Holds                                             | Rows                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | -------------------- |
| [settings-pages-catalog-source-control-github-host-sp-sc-17-to-sp-sc-30](./settings-pages-catalog-source-control-github-host-sp-sc-17-to-sp-sc-30.md) | Source control providers; Source control & issues | SP-SC-17 to SP-SC-30 |
| [settings-pages-catalog-source-control-github-host-sp-sc-31-to-sp-sc-42](./settings-pages-catalog-source-control-github-host-sp-sc-31-to-sp-sc-42.md) | Source control providers; Source control & issues | SP-SC-31 to SP-SC-42 |
