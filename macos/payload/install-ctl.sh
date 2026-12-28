#!/bin/sh
# Installs the root-owned control helper and a passwordless sudo rule for its owner.
# Called as root: install-ctl.sh <payload-dir> <user-data-root>
set -eu

SOURCE=$1
DATA_ROOT=$2
CTL_DIR='/Library/PrivilegedHelperTools'
CTL="$CTL_DIR/zapret-control-ctl"
SUDOERS='/etc/sudoers.d/zapret-control'

case "$DATA_ROOT" in
    /Users/*/'Library/Application Support/ZapretMac') ;;
    *) echo 'invalid user data path'; exit 1 ;;
esac

if [ ! -f "$SOURCE/zapret-control-ctl" ]; then
    echo 'zapret-control-ctl not found in payload' >&2
    exit 1
fi

OWNER=$(/usr/bin/stat -f '%Su' "$DATA_ROOT" 2>/dev/null || true)
case "$OWNER" in
    ''|*[!A-Za-z0-9._-]*) echo 'invalid data root owner'; exit 1 ;;
esac
# Never grant the passwordless rule to root or a system account.
if [ "$OWNER" = 'root' ] || [ "$OWNER" = 'daemon' ] || [ "$OWNER" = 'nobody' ]; then
    echo 'invalid data root owner'; exit 1
fi

/bin/mkdir -p "$CTL_DIR"
/usr/sbin/chown root:wheel "$CTL_DIR"
/bin/chmod 0755 "$CTL_DIR"
/usr/bin/install -m 0755 -o root -g wheel "$SOURCE/zapret-control-ctl" "$CTL"

/bin/mkdir -p /etc/sudoers.d
TMP="$SUDOERS.tmp.$$"
/bin/rm -f "$TMP"
/bin/cat > "$TMP" <<RULE
# Zapret Control: allow $OWNER to start/stop the Zapret macOS engine without a password prompt.
$OWNER ALL=(root) NOPASSWD: $CTL start, $CTL stop, $CTL restart
RULE
/usr/sbin/chown root:wheel "$TMP"
/bin/chmod 0440 "$TMP"
if ! /usr/sbin/visudo -c -q -f "$TMP" >/dev/null 2>&1; then
    /bin/rm -f "$TMP"
    echo 'failed to validate sudoers rule' >&2
    exit 1
fi
/bin/mv -f "$TMP" "$SUDOERS"
/usr/sbin/chown root:wheel "$SUDOERS"
/bin/chmod 0440 "$SUDOERS"
