#!/bin/sh
# The one line of deploy/install.sh, tried for real on a machine that is thrown
# away afterwards: it comes, it is asked from outside, it is renewed, one that
# is broken does not stay, and all of it goes again. In the place of garden-node
# stands tests/fixtures/garden-node.ts; everything else is what it will be.
#
#   sudo sh tests/deploy/line.sh
set -eu
here=$(cd "$(dirname "$0")/../.." && pwd); work=$(mktemp -d); chmod 755 "$work"; line="$here/deploy/install.sh"
case "$(uname -m)" in aarch64 | arm64) arch=arm64 ;; *) arch=x64 ;; esac
say() { printf '\n== %s\n' "$*"; }
fail() { printf 'line.sh: %s\n' "$*" >&2; exit 1; }
pack() { gzip -9ncf "$1" > "$work/$2/garden-node-linux-$arch.gz"; (cd "$work/$2" && sha256sum "garden-node-linux-$arch.gz" > "garden-node-linux-$arch.gz.sha256"); }
asks() { curl --fail --silent --show-error --insecure --max-time 10 "https://localhost$1"; }

tar -czf "$work/source.tar.gz" -C "$here" --exclude=./node_modules --exclude=./dist --exclude=./.git --exclude=./test-results --exclude=./assets --transform 's,^\.,budlumxyz-main,' .
# shellcheck disable=SC2016
printf '#!/bin/sh\nexec /opt/budlumxyz/now/node/bin/node --disable-warning=ExperimentalWarning /opt/budlumxyz/now/site/tests/fixtures/garden-node.ts "$@"\n' > "$work/good.sh"; printf '#!/bin/sh\nexit 1\n' > "$work/bad.sh"
mkdir "$work/good" "$work/bad" "$work/other"; pack "$work/good.sh" good; pack "$work/bad.sh" bad; pack "$work/good.sh" other; printf '%064d  x\n' 0 > "$work/other/garden-node-linux-$arch.gz.sha256"
export SOURCE="file://$work/source.tar.gz" WAIT=60
with() { NODE_GZ="file://$work/$1/garden-node-linux-ARCH.gz" sh "$line" localhost; }

say 'it comes'; with good; asks /v1/status | grep -q '"month":"2027-01"' || fail 'it has no month'; asks '/v1/search?words=rosa' | grep -q Rosa || fail 'nobody is there'; [ "$(stat -c %U /var/lib/budlumxyz/garden)" = budlumxyz ] || fail 'the node has no folder of its own'
first=$(readlink /opt/budlumxyz/now)
say 'it is renewed'; sleep 1; with good; [ "$(readlink /opt/budlumxyz/now)" != "$first" ] || fail 'it is the same'; asks /health | grep -q '"ok":true' || fail 'it is not well'; second=$(readlink /opt/budlumxyz/now)
say 'one that does not run is not left there'; sleep 1; if with bad; then fail 'nobody noticed'; fi; [ "$(readlink /opt/budlumxyz/now)" = "$second" ] || fail 'the broken one stayed'; asks /v1/status > /dev/null || fail 'what ran before does not run'
say 'nor one that is not what was published'; sleep 1; if with other; then fail 'nobody noticed'; fi; [ "$(readlink /opt/budlumxyz/now)" = "$second" ] || fail 'it was taken'; [ "$(find /opt/budlumxyz -maxdepth 1 -type d -name '2*' | wc -l)" = 2 ] || fail 'half of it is still there'
say 'it goes'; sh "$line" --remove; if curl --silent --max-time 5 http://127.0.0.1:8790/health > /dev/null; then fail 'it still answers'; fi; for one in /opt/budlumxyz /var/lib/budlumxyz /etc/systemd/system/budlumxyz.service /etc/systemd/system/garden-node.service /etc/caddy/budlumxyz.caddy; do [ ! -e "$one" ] || fail "$one is still there"; done; if grep -q budlumxyz /etc/caddy/Caddyfile; then fail 'Caddy still asks for it'; fi
rm -rf "$work"; say 'all of it holds'
