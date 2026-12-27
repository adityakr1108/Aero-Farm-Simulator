export function AeroFarmMark({ size = 36 }: { size?: number }) {
  return (
    <img
      src="/aerofarm-oauth-logo.png"
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-lg border border-[#dbe7ce] bg-[#f0f6e8] object-contain [image-rendering:pixelated]"
    />
  );
}
