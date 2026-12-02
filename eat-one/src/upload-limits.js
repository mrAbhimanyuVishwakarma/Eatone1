// Leave room for multipart headers under the Vercel Function request limit.
export const imageUploadMaxMB = 4;
export const imageUploadMaxBytes = imageUploadMaxMB * 1_000_000;
export const imageUploadSizeError = `Choose an image smaller than ${imageUploadMaxMB} MB.`;
