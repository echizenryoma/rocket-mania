# Zero-dependency classic scripts at 640 × 480

We ship the game as hand-written classic `<script>` files with no bundler, framework, or ES-module
dependency, because the port must run by double-clicking `web/index.html` under `file://` as well as
from a static HTTP host; ES modules and bundled runtime fetches fail under `file://` CORS. The
trade-off is no module graph and a small global namespace (`window.RM`), mitigated by the one-file-per-
responsibility layout and a 640 × 480 logical/2× backing-store contract.
