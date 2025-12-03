declare module '@google/earthengine' {
  export interface EE {
    data: {
      authenticateViaPrivateKey(
        credentials: { client_email: string; private_key: string },
        onSuccess: () => void,
        onError: (error: any) => void,
      ): void;
    };
    initialize(
      opt_baseurl?: string | null,
      opt_tileurl?: string | null,
      opt_successCallback?: () => void,
      opt_errorCallback?: (error: any) => void,
    ): void;
    Image(path: string): EEImage;
    ImageCollection(path: string | EEList): EEImageCollection;
    Geometry: {
      Polygon(coordinates: number[][][]): EEGeometry;
    };
    Filter: {
      eq(property: string, value: any): EEFilter;
    };
    Date(date: string): EEDate;
    List: EEListConstructor;
    Feature(geometry: any, properties: any): EEFeature;
    Reducer: {
      toList(): EEReducer;
      sum(): EEReducer;
    };
  }

  interface EEListConstructor {
    (array: any): EEList;
    sequence(start: number, end: any): EEList;
  }

  interface EEImage {
    clip(geometry: EEGeometry): EEImage;
    getMap(
      visParams: { min?: number; max?: number; palette?: string[]; opacity?: number },
      callback: (map: { urlFormat: string }) => void,
    ): void;
    getInfo(callback: (info: any, error?: any) => void): void;
    select(bandNames: string | string[], newNames?: string[]): EEImage;
    eq(value: number): EEImage;
    neq(value: number): EEImage;
    gte(value: number): EEImage;
    lt(value: number): EEImage;
    and(other: EEImage): EEImage;
    or(other: EEImage): EEImage;
    unmask(value?: number): EEImage;
    selfMask(): EEImage;
    updateMask(mask: EEImage): EEImage;
    reduceRegion(params: {
      reducer: EEReducer;
      geometry: EEGeometry;
      scale: number;
      tileScale?: number;
      bestEffort?: boolean;
      maxPixels?: number;
    }): EEDictionary;
    set(key: string, value: any): EEImage;
    get(key: string): any;
    sum(): EEImage;
  }

  interface EEImageCollection {
    filterDate(start: EEDate | string, end: EEDate | string): EEImageCollection;
    select(bandNames: string | string[], newNames?: string[]): EEImageCollection;
    mosaic(): EEImage;
    sum(): EEImage;
    filter(filter: EEFilter): EEImageCollection;
    map(func: (image: EEImage) => any): EEFeatureCollection;
    reduceColumns(reducer: EEReducer, selectors: string[]): EEDictionary;
  }

  interface EEGeometry {}

  interface EEFilter {}

  interface EEDate {
    difference(other: EEDate | string, unit: string): any;
    advance(amount: number | any, unit: string): EEDate;
    format(format: string): any;
    millis(): any;
  }

  interface EEList {
    distinct(): EEList;
    sort(): EEList;
    reverse(): EEList;
    get(index: number): EEComputedObject;
    map(func: (item: any) => any): EEList;
    evaluate(callback: (result: any, error?: any) => void): void;
  }

  interface EEComputedObject {
    evaluate(callback: (result: any, error?: any) => void): void;
  }

  interface EEFeature {}

  interface EEFeatureCollection {
    aggregate_array(property: string): EEComputedObject;
  }

  interface EEReducer {}

  interface EEDictionary {
    get(key: string): any;
    evaluate(callback: (result: any, error?: any) => void): void;
  }

  const ee: EE;
  export = ee;
}
