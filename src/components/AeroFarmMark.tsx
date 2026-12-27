export function AeroFarmMark({ size = 36 }: { size?: number }) {
  return (
    <img
      src="/aerofarm-mark.png"
      alt=""
      width={size}
      height={size}
      className="shrink-0 object-contain"
    />
  );
}
