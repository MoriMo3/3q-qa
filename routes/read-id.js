module.exports = function readId(value) {
  if (!/^[1-9]\d*$/.test(value)) {
    return null;
  }
  const id = Number(value);
  return id <= 2147483647 ? id : null;
};
