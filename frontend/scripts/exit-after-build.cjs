// Preloaded into `ng build` (see the "build:ci" script in package.json).
//
// With this Angular/esbuild version the build finishes but leaves esbuild's background service
// running, so the Node process never exits. Locally that is only annoying; in Docker and
// GitHub Actions the build step would hang forever. Once Angular prints its final line we give it
// a few seconds to exit on its own, then exit with the build's result.
const DONE = /Output location:|Application bundle generation failed/;
let finished = false;

function watch(chunk) {
  if (finished) return;
  const text = String(chunk);
  if (!DONE.test(text)) return;
  finished = true;
  const failed = /generation failed/.test(text);
  setTimeout(() => process.exit(failed ? 1 : process.exitCode ?? 0), 3000).unref();
}

for (const stream of [process.stdout, process.stderr]) {
  const write = stream.write.bind(stream);
  stream.write = (chunk, ...rest) => {
    watch(chunk);
    return write(chunk, ...rest);
  };
}
