/** Leave the site for `url`. On its own so tests can see where a reader is sent. */
export const goTo = (url: string) => {
  window.location.href = url;
};
