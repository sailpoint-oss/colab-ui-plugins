# Access Request Hack

A demo only of a different way to present the Access Request page to users. The two main objectives are to present the Access Request data in more helpful groupings that are easier for users to explore, and to showcase how UI plugins can use native browser APIs for a smooth and visually rich UX with robust, layered animations. 

[Access Request Hack screenshot](docs/screenshot.png)

## What to expect

The data is completely mocked but is mappable to real ISC data. The "What kind of access?" step uses a curated business taxonomy but maps to the native model. The tooltips in the question mark icons carry the true meaning. These business buckets overlap a bit in reality, so those items would resolve to be mutually-exclusive by precedence. Additionally, each requestable item shows a risk score with details for how the risk score is calculated. 

The business groupings consist of:
- Job Roles (Requestable Type: ROLE)
- Applications (Access Profiles & Entitlements on app connectors)
- Infrastructure Controls (Access on cloud / infra connectors)
- Governance & Compliance (Access tagged SOX / PII / PCI or SoD-sensitive)

Given that the experience of this plugin depends on pre-fetching the data, the "Who are you requesting this for" is a natural cover for pre-fetching the data for a latency-free experience.

The theme of the plugin was chosen based on SailPoint's 2026 Navigate of Solar Punk. Given that Navigate takes place in October, an autumnal aesthetic was combined with Solar Punk visuals. Every click has micro interactions and animations to give the plugin an experience that feels playful and inviting. 

## Prerequisites

- Node.js (matches Angular 21 requirements)
- [SailPoint CLI](https://developer.sailpoint.com/docs/tools/cli) installed and configured
- HTTPS trust for `ng serve --ssl` (needed for `npm start`)

## Getting started

Run these in order:

```bash
npm install                 # install dependencies
npm test                    # run unit tests
npm run build               # compile the plugin
sail ui-plugins create      # first time only; later: sail ui-plugins push-manifest
sail ui-plugins upload      # upload the build to your tenant
```

Open the plugin in Identity Security Cloud as a normal installed plugin.

## Making changes

To iterate on the plugin in your tenant without uploading a build each time:

```bash
sail ui-plugins link        # point your identity at this server
npm start                   # local HTTPS server on port 4200 (keeps running)
```

Open Identity Security Cloud with `?spPluginDev=access-request-hack`. The host loads this local server inside the live tenant.
