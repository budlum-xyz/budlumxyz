#!/bin/sh
# The server of budlum.xyz on a machine of your own, with one line:
#
#   curl -fsSL https://raw.githubusercontent.com/budlum-xyz/budlumxyz/main/deploy/install.sh | sudo sh -s -- api.budlum.xyz
#
# The name is the one it answers under, and it has to lead to this machine. What
# it needs it brings along: Node, Caddy with a certificate for the name, and
# garden-node, a validator of the testnet without a window. Both programs run as
# a user of their own, come back after a restart, and go over to each new month
# by themselves. The same line once more takes the newest of everything; when
# that does not answer, what ran before is put back.
#
#   … | sudo sh -s -- --remove     takes all of it away again
#
# Debian 12 or Ubuntu 24.04 and newer, x64 or arm64. Nobody's keys come here.
set -eu
umask 022

# Where everything comes from. Each can be another place, a file too: NODE_GZ=file:///… sh install.sh …
SOURCE="${SOURCE:-https://codeload.github.com/budlum-xyz/budlumxyz/tar.gz/refs/heads/main}"
NODE_GZ="${NODE_GZ:-https://budlum.com/garden/garden-node-linux-ARCH.gz}"
NODEJS="${NODEJS:-https://nodejs.org/dist/latest-v22.x}"
OPT=/opt/budlumxyz; STATE=/var/lib/budlumxyz; UNITS=/etc/systemd/system; PROXY=/etc/caddy/budlumxyz.caddy
# How long the testnet may take to be joined, in seconds.
WAIT="${WAIT:-300}"
HERE=http://127.0.0.1:8790; BOTH='garden-node.service budlumxyz.service'

say() { printf '%s\n' "$*"; }
fail() { printf 'install.sh: %s\n' "$*" >&2; exit 1; }
get() { curl --fail --silent --show-error --location --retry 3 --output "$2" "$1" || fail "$1 did not come"; }
checked() { [ "$(sha256sum "$1" | cut -d' ' -f1)" = "$2" ] || fail "$1 is not the file that was published"; }
# Whether both of them answer, looked at for so many seconds.
answers() { left=$1; while ! curl --fail --silent --max-time 5 --output /dev/null "$HERE/health"; do left=$((left - 3)); [ "$left" -gt 0 ] || return 1; sleep 3; done; }

remove() {
  # shellcheck disable=SC2086
  systemctl disable --now $BOTH 2> /dev/null || true
  rm -f "$UNITS/garden-node.service" "$UNITS/budlumxyz.service"; systemctl daemon-reload
  if [ -f "$PROXY" ]; then rm -f "$PROXY"; sed -i '\|^import budlumxyz.caddy$|d' /etc/caddy/Caddyfile; systemctl reload caddy || true; fi
  rm -rf "$OPT" "$STATE"; if id budlumxyz > /dev/null 2>&1; then userdel budlumxyz; fi
  say 'It is gone. Caddy is still here: apt-get remove caddy takes it away as well.'
}

# Everything one run needs lies in one folder: then the last one can be put back as it was.
bring() {
  to=$1; mkdir -p "$to"; work=$(mktemp -d); trap 'rm -rf "$work" "$to"' EXIT
  say 'Node …'; get "$NODEJS/SHASUMS256.txt" "$work/sums"; line=$(grep -- "-linux-$arch.tar.gz\$" "$work/sums" | head -n 1); [ -n "$line" ] || fail "there is no Node for $arch"
  get "$NODEJS/${line##* }" "$work/node.tar.gz"; checked "$work/node.tar.gz" "${line%% *}"; mkdir "$to/node"; tar -xzf "$work/node.tar.gz" -C "$to/node" --strip-components=1 --no-same-owner
  say 'garden-node …'; from=$(printf '%s' "$NODE_GZ" | sed "s/ARCH/$arch/"); get "$from" "$work/garden-node.gz"; get "$from.sha256" "$work/garden-node.sha256"; checked "$work/garden-node.gz" "$(cut -d' ' -f1 "$work/garden-node.sha256")"; gzip -dc "$work/garden-node.gz" > "$to/garden-node"; chmod 755 "$to/garden-node"
  say 'The server …'; get "$SOURCE" "$work/source.tar.gz"; mkdir "$to/site"; tar -xzf "$work/source.tar.gz" -C "$to/site" --strip-components=1 --no-same-owner
  for one in package.json shared server/src/main.ts site/src/wallet/pkg/wallet.wasm deploy/garden-node.service deploy/budlumxyz.service; do [ -e "$to/site/$one" ] || fail "$SOURCE has no $one"; done
  trap - EXIT; rm -rf "$work"
}

# From now on this folder is the one that runs.
runs() { ln -sfn "$1" "$OPT/now.new"; mv -T "$OPT/now.new" "$OPT/now"; cp "$1/site/deploy/garden-node.service" "$1/site/deploy/budlumxyz.service" "$UNITS/"; systemctl daemon-reload; for one in $BOTH; do systemctl enable --quiet "$one"; systemctl restart "$one"; done; }

# TLS in front of it. Where something else stands at the door already, that is left as it is.
proxy() {
  if ! command -v caddy > /dev/null; then
    if ss -H -ltn '( sport = :80 or sport = :443 )' | grep -q .; then say "Something else answers on port 80 or 443 here: let it pass $host on to $HERE, without holding anything back (server/README.md)."; return 1; fi
    apt-get install -y -q caddy > /dev/null || fail 'there is no package caddy for this system: Debian 12 or Ubuntu 24.04 have one'
  fi
  sed "s/^api\.budlum\.xyz /$host /" "$OPT/now/site/deploy/Caddyfile" > "$PROXY"; grep -qx 'import budlumxyz.caddy' /etc/caddy/Caddyfile 2> /dev/null || printf '\nimport budlumxyz.caddy\n' >> /etc/caddy/Caddyfile
  caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile > /dev/null 2>&1 || fail '/etc/caddy/Caddyfile does not hold'; systemctl enable --quiet caddy; systemctl reload-or-restart caddy
  if command -v ufw > /dev/null && ufw status | grep -q '^Status: active'; then ufw allow 80/tcp > /dev/null; ufw allow 443/tcp > /dev/null; fi
}

main() {
  host=''; for one in "$@"; do case "$one" in --remove) host=--remove ;; -*) fail "what is $one?" ;; *) host=$one ;; esac; done
  [ "$(id -u)" = 0 ] || fail 'it has to run as root: sudo sh …'; [ -d /run/systemd/system ] || fail 'this machine has no systemd'
  if [ "$host" = --remove ]; then remove; return; fi
  printf '%s' "$host" | grep -Eqx '[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*' || fail 'under which name does it answer? … | sudo sh -s -- api.budlum.xyz'
  case "$(uname -m)" in x86_64) arch=x64 ;; aarch64 | arm64) arch=arm64 ;; *) fail "there is no garden-node for $(uname -m)" ;; esac
  command -v apt-get > /dev/null || fail 'this is for Debian and Ubuntu'; export DEBIAN_FRONTEND=noninteractive
  apt-get update -q > /dev/null || true; apt-get install -y -q curl ca-certificates iproute2 > /dev/null
  id budlumxyz > /dev/null 2>&1 || useradd --system --home-dir "$STATE" --no-create-home --shell /usr/sbin/nologin budlumxyz

  before=$(readlink "$OPT/now" 2> /dev/null || true); well=''; if [ -n "$before" ] && answers 1; then well=1; fi
  next="$OPT/$(date -u +%Y%m%d-%H%M%S)"; bring "$next"; runs "$next"; say 'It joins the testnet …'
  if ! answers "$WAIT"; then
    if [ -n "$well" ]; then runs "$before"; rm -rf "$next"; if answers "$WAIT"; then fail 'the new one did not answer: what ran before runs again'; fi; fi
    fail 'it does not answer yet: journalctl -u garden-node -u budlumxyz says why. It goes on trying'
  fi
  # The one before stays, for whoever wants to go back to it: everything older goes.
  for one in "$OPT"/2*; do case "$one" in "$next" | "$before") ;; *) rm -rf "$one" ;; esac; done

  front=1; proxy || front=''
  # shellcheck disable=SC2016
  "$OPT/now/node/bin/node" -p '(({ month, block, wallets }) => `It answers on this machine: the testnet of ${month}, block ${block}, ${wallets} wallets.`)(JSON.parse(process.argv[1]))' "$(curl --fail --silent "$HERE/v1/status")"; [ -n "$front" ] || return 0
  if ! getent hosts "$host" > /dev/null; then say "$host leads nowhere yet: give it an A record with the address of this machine. The certificate comes by itself then."; return; fi
  left=60; while ! curl --fail --silent --max-time 5 --output /dev/null "https://$host/health"; do left=$((left - 3)); if [ "$left" -le 0 ]; then say "https://$host does not answer yet. The name has to lead to this machine, and ports 80 and 443 have to be open: journalctl -u caddy says what is missing. It goes on trying."; return; fi; sleep 3; done
  say "https://$host answers."
}
main "$@"
