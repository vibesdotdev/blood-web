# Security

Report a security problem [privately on GitHub](https://github.com/vibesdotdev/blood-web/security/advisories/new), not in a public issue. You need a GitHub account.

If that page doesn't open, [open an issue](https://github.com/vibesdotdev/blood-web/issues/new) that says only that you found a security problem. Leave out the details, and we'll arrange a private way to send them.

In the private report, say which version of `blood-web` you use, in which browser or version of Node, and how to make the problem happen.

Only the newest version on npm gets fixes.

This package runs the code it checks, in WebAssembly. Code that gets out of there, such as by reading the page, using the network or going on after its time limit, is worth reporting.

For a problem in Blood's own compiler or standard library, follow [Blood's policy](https://github.com/anomalyco/blood/security/policy).
