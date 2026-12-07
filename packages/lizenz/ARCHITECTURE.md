# Architecture

The package derives a SHA-256 content hash from an application-provided license text. A valid acceptance must match the definition id, version, and hash. Applications persist the returned JSON themselves and enforce the gate at their privileged boundary.
