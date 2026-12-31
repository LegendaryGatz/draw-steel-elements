#!/usr/bin/env bash
# TEMPORARY for GH #293; not for the PR. Runs only the probe: current and original source, on two Obsidian versions.
set -u
OLD=1c7e9c73385b7feeebcceb27284873a49083f84c
run() { # label
	for v in 1.15.1 1.14.4; do
		sed -i "s/^const PINNED = .*/const PINNED = '$v';/" e2e/run.mjs
		echo "P293-RUN $1 $v"
		P293_RUN="$1 $v" node e2e/run.mjs --element=zz-probe --shards=1 || echo "P293-FAILED $1 $v"
	done
}
run now
git fetch --depth=1 origin "$OLD" && rm -rf src && git checkout FETCH_HEAD -- src main.ts styles-source.css && git checkout HEAD -- src/utils/grayMatterStub.ts && run then || echo "P293-FAILED checkout"
exit 0
