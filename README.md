# Datacircle for Twenty

Find the best GTM APIs from Twenty. We benchmark all the GTM APIs and we put the results on our website, [datacircle.dev](https://datacircle.dev).

This app adds four functions on Datacircle's open API, https://api.datacircle.dev/v1. Twenty's AI chat and agents call them as tools, and each one is a step in the workflow builder.

| Step in workflows | Tool for Twenty's AI | Call |
| --- | --- | --- |
| Datacircle: list the APIs | `app_datacircle_list_apis` | `GET /apis` |
| Datacircle: who is best for an API | `app_datacircle_best_plans` | `GET /apis/{slug}/best` |
| Datacircle: search the plans | `app_datacircle_search_plans` | `GET /plans` |
| Datacircle: one provider on every API | `app_datacircle_get_provider` | `GET /providers/{slug}` |

## Install

In Twenty, open Settings > Applications > Marketplace and install Datacircle. Until Twenty's review lists it, turn on Show unlisted apps in the filter first. From the CLI:

```bash
twenty app install --universal-identifier 819bc7e0-72c4-4e5b-b474-ba3ba1dadd02
```

It needs no key and no account. It works on Twenty 2.65 or later.

## Example

Ask the AI chat: "Who is best for email finder APIs, and what do 1,000 emails cost with each?"

## Data

The app reads and writes no record of your workspace. Each call sends only its inputs to api.datacircle.dev: an API's name, words to search or a provider's name. Privacy policy: https://datacircle.dev/privacy

**Pricing:** Free. Each address can make 60 calls a minute.

## Support

wayne@datacircle.dev, or an [issue](https://github.com/waynehamadi/twenty-app-datacircle/issues).
