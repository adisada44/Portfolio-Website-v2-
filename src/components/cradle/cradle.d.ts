declare const cradle: {
  range: [number, number, number];
  mount(
    host: { stage: HTMLElement; svg: SVGSVGElement; strikeInterval: number },
    angle: number,
  ): { destroy: () => void };
};

export default cradle;
