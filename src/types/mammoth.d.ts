declare module 'mammoth/mammoth.browser' {
  interface ArrayBufferInput {
    arrayBuffer: ArrayBuffer;
  }

  interface Result {
    value: string;
    messages: Array<{
      type: 'warning' | 'error';
      message: string;
    }>;
  }

  interface MammothBrowser {
    convertToHtml: (
      input: ArrayBufferInput,
      options?: Record<string, unknown>
    ) => Promise<Result>;
    extractRawText: (input: ArrayBufferInput) => Promise<Result>;
  }

  const mammoth: MammothBrowser;
  export default mammoth;
}
