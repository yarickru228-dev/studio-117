// Сборка сайта: страницы из src/ превращаются в обычные html в _site/.
// Папки css, js, img, fonts, logo и иконки копируются как есть.
module.exports = function (eleventyConfig) {
  for (const p of ['css', 'js', 'img', 'fonts', 'logo', 'favicon.svg', 'apple-touch-icon.png']) {
    eleventyConfig.addPassthroughCopy(p);
  }
  return {
    templateFormats: ['njk'],
    htmlTemplateEngine: 'njk',
    dir: { input: 'src', output: '_site', includes: '_includes' }
  };
};