#!/bin/sh
# Ensures YouTube domains resolve when the local/ISP DNS returns NXDOMAIN.
# Prefers targeted /etc/resolver entries pointing only YouTube domains at Quad9;
# falls back to setting Quad9 DNS on the network service of the default route.
set -u

DEST=$1
DATA_ROOT=${2:-}
LOG="$DEST/engine.log"
RESOLVER_DIR=/etc/resolver
DNS1=9.9.9.9
DNS2=149.112.112.112
DOMAINS="youtube.com youtu.be yt.be ytimg.com googlevideo.com ggpht.com googleusercontent.com youtube-nocookie.com youtubekids.com youtube.googleapis.com youtubei.googleapis.com youtubeembeddedplayer.googleapis.com"

log() { echo "zapret-control dns: $*" >> "$LOG" 2>/dev/null || true; }

resolves_youtube() {
    /usr/bin/dscacheutil -q host -a name www.youtube.com 2>/dev/null | /usr/bin/grep -q 'ip_address:'
}

flush_dns() {
    /usr/bin/dscacheutil -flushcache >/dev/null 2>&1 || true
    /usr/bin/killall -HUP mDNSResponder >/dev/null 2>&1 || true
    sleep 1
}

if resolves_youtube; then
    log "YouTube DNS already works, leaving DNS settings unchanged"
    exit 0
fi

/bin/mkdir -p "$RESOLVER_DIR"
for d in $DOMAINS; do
    f="$RESOLVER_DIR/$d"
    if [ -f "$f" ] && ! /usr/bin/grep -q "$DNS1" "$f" 2>/dev/null; then
        log "existing custom resolver exists for $d, skipping resolver file"
        continue
    fi
    printf 'nameserver %s\nnameserver %s\ntimeout 5\n' "$DNS1" "$DNS2" > "$f"
    /usr/sbin/chown root:wheel "$f" 2>/dev/null || true
    /bin/chmod 644 "$f"
done

flush_dns

if resolves_youtube; then
    log "YouTube DNS configured via /etc/resolver -> $DNS1"
    exit 0
fi

# Fallback: set DNS for the network service that owns the current default route.
IFACE=$(/sbin/route -n get default 2>/dev/null | /usr/bin/awk '/interface:/{print $2; exit}')
SERVICE=$(/usr/sbin/networksetup -listnetworkserviceorder 2>/dev/null | /usr/bin/awk -v dev="$IFACE" '
    /^\([0-9]+\) / { svc=$0; sub(/^\([0-9]+\) /, "", svc) }
    /Device: / { d=$0; sub(/^.*Device: /, "", d); sub(/\).*$/, "", d); gsub(/ /, "", d); if (d == dev) { print svc; exit } }
')
if [ -n "$SERVICE" ]; then
    if /usr/sbin/networksetup -setdnsservers "$SERVICE" "$DNS1" "$DNS2" >/dev/null 2>&1; then
        flush_dns
        if resolves_youtube; then
            log "YouTube DNS configured via network service '$SERVICE' -> $DNS1"
            exit 0
        fi
        log "setdnsservers on '$SERVICE' completed, but YouTube still does not resolve"
    else
        log "networksetup failed for service '$SERVICE'"
    fi
else
    log "could not determine network service for interface '$IFACE'"
fi

log "WARNING: YouTube DNS is still not resolving after configuration"
exit 0
