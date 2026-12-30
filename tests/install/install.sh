#!/bin/sh
# Runs the installer of a release against local files, as a user of this computer would.
#
# Run `sh tests/install/install.sh dist/release 0.0.1`. A stand-in for curl reads the files of the
# release from the folder, because the release is not public yet. Everything else is real.
set -eu

release=$(cd "$1" && pwd)
version=$2
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

fail() {
  echo "FAIL $*" >&2
  exit 1
}

mkdir "$work/bin" "$work/home"
cat > "$work/bin/curl" <<'EOF'
#!/bin/sh
output=''
while [ $# -gt 1 ]; do
  if [ "$1" = --output ]; then output=$2; shift; fi
  shift
done
case "$1" in
  "https://github.com/wevm/sanguine/releases/download/cli@$VERSION/"*) ;;
  *) echo "unexpected address: $1" >&2; exit 1 ;;
esac
cp "$RELEASE/${1##*/}" "$output"
EOF
chmod +x "$work/bin/curl"

install() {
  env -i HOME="$work/home" PATH="$work/bin:$PATH" RELEASE="$1" VERSION="$version" \
    sh "$release/install.sh"
}

install "$release"
program="$work/home/.local/bin/sanguine"
[ "$("$program" --version)" = "$version" ] || fail 'the program reports another version'

printf 'month,revenue\nJan,41\nFeb,38\n' | "$program" draw > "$work/chart.svg"
grep -q '>Feb</text>' "$work/chart.svg" || fail 'the program draws no chart'

# A second run replaces the program.
install "$release" > /dev/null

cp -R "$release" "$work/damaged"
for file in "$work"/damaged/*.gz; do printf x >> "$file"; done
if install "$work/damaged" 2> "$work/error"; then fail 'a damaged download installs'; fi
grep -q 'checksum mismatch' "$work/error" || fail "unexpected error: $(cat "$work/error")"
[ "$("$program" --version)" = "$version" ] || fail 'a damaged download replaces the program'

echo "ok $(uname -sm)"
