# Ollim (올림)

Worship presentation software for small Korean churches, based on [ChurchApps/FreeShow v1.6.7](https://github.com/ChurchApps/FreeShow/tree/v1.6.7). This downstream project is licensed under GNU GPL-3.0; the upstream project, authors and notices retain their respective attribution.

Ollim addresses the practical needs of Korean-speaking volunteer operators. Its downstream work includes Korean defaults and documentation, a simplified operator screen with live and next-slide previews, output and stage workflow improvements, and desktop release tooling.

## Development

This is a reviewed community-development snapshot derived from the published Ollim 1.7.1 source archive. It is not the original release archive or an official signed installer. The snapshot removes production-specific deployment configuration, bundled liturgical texts, donation data and font assets pending provenance verification. Automatic updates are disabled for the development snapshot. Cloud remote-control and interaction features are disabled unless a developer configures an independent Firebase project through the VITE_OLLIM_FIREBASE_API_KEY, VITE_OLLIM_FIREBASE_AUTH_DOMAIN, VITE_OLLIM_FIREBASE_DATABASE_URL, VITE_OLLIM_FIREBASE_PROJECT_ID and VITE_OLLIM_FIREBASE_APP_ID build-time variables and sets appropriate security rules. Do not use another project’s backend without authorization. Use only material that you have permission to import and display.

Requirements: Node.js 22.12 or newer, npm, Python 3.12 with setuptools, and the native build tools described in [upstream development instructions](UPSTREAM_README.md#help-the-development). On Linux, install libfontconfig development headers; native dependencies and desktop packaging may require platform-specific setup.

```sh
npm ci
npm start
npm run test:unit
npm run build
```

The source snapshot is for code review and development. An installer built from this snapshot is separate from the original Ollim release. The published original source remains available at [Ollim 1.7.1 source archive](https://ollim.ollim-app.workers.dev/Ollim-1.7.1-source.zip).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Bug reports and proposed improvements are welcome. Please report reproducible behavior with synthetic sample slides, not real congregational data or confidential materials.

## License and attribution

GPL-3.0. See [LICENSE](LICENSE) and [UPSTREAM_README.md](UPSTREAM_README.md). Ollim is a downstream project, not the owner of FreeShow. Dependencies and other third-party works retain their respective licenses.
