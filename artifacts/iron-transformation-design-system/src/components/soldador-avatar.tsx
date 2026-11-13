import "./soldador-avatar.css";

export type SoldadorAvatarState = "idle" | "thinking" | "talking" | "greeting";
export type SoldadorAvatarSize = "mini" | "compact" | "small" | "large";

type SoldadorAvatarProps = {
  state?: SoldadorAvatarState;
  size?: SoldadorAvatarSize;
  className?: string;
};

export function SoldadorAvatar({
  state = "idle",
  size = "compact",
  className = "",
}: SoldadorAvatarProps) {
  return (
    <span
      className={`it-soldador-avatar ${className}`.trim()}
      data-state={state}
      data-size={size}
      aria-hidden="true"
    >
      <span className="it-soldador-figure">
        <span className="it-soldador-neck" />
        <span className="it-soldador-torso"><span className="it-soldador-apron" /></span>
        <span className="it-soldador-arm it-soldador-arm-left"><span className="it-soldador-glove" /></span>
        <span className="it-soldador-arm it-soldador-arm-right">
          <span className="it-soldador-torch">
            <span className="it-soldador-tip">
              <i style={{ "--spark-x": "-2.6em", "--spark-y": "-2.4em", "--spark-delay": "0s" } as React.CSSProperties} />
              <i style={{ "--spark-x": "2.4em", "--spark-y": "-2.8em", "--spark-delay": ".1s" } as React.CSSProperties} />
              <i style={{ "--spark-x": "-1.2em", "--spark-y": "-3em", "--spark-delay": ".2s" } as React.CSSProperties} />
              <i style={{ "--spark-x": "1.4em", "--spark-y": "-1.6em", "--spark-delay": ".3s" } as React.CSSProperties} />
              <i style={{ "--spark-x": "3em", "--spark-y": "-1.2em", "--spark-delay": ".4s" } as React.CSSProperties} />
              <i style={{ "--spark-x": "-3em", "--spark-y": "-1em", "--spark-delay": ".5s" } as React.CSSProperties} />
              <i style={{ "--spark-x": ".4em", "--spark-y": "-3.4em", "--spark-delay": ".6s" } as React.CSSProperties} />
              <i style={{ "--spark-x": "-.6em", "--spark-y": "-1.8em", "--spark-delay": ".15s" } as React.CSSProperties} />
            </span>
          </span>
          <span className="it-soldador-glove" />
        </span>
        <span className="it-soldador-head">
          <span className="it-soldador-face">
            <i className="it-soldador-brow it-soldador-brow-left" />
            <i className="it-soldador-brow it-soldador-brow-right" />
            <i className="it-soldador-eye it-soldador-eye-left" />
            <i className="it-soldador-eye it-soldador-eye-right" />
            <i className="it-soldador-nose" />
            <i className="it-soldador-mustache" />
            <i className="it-soldador-mouth" />
          </span>
          <span className="it-soldador-helmet" />
          <span className="it-soldador-shield"><span className="it-soldador-glass" /></span>
        </span>
      </span>
    </span>
  );
}

