import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#172126",
        slateui: "#edf2f4",
        tealops: "#087f7b",
        amberops: "#c47a10",
        danger: "#bf2f2f"
      },
      boxShadow: {
        panel: "0 10px 25px rgba(23, 33, 38, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;
