export function applyWinterTheme(html){
  html=html.replace(/<body\b([^>]*)>/i,(_,attributes)=>{
    const match=attributes.match(/\bclass="([^"]*)"/);
    const classes=new Set((match?.[1]||'').split(/\s+/).filter(Boolean));
    classes.delete('gp-winter-home');
    classes.add('gp-winter-page');
    const value=`class="${[...classes].join(' ')}"`;
    return '<body'+(match?attributes.replace(match[0],value):attributes+' '+value)+'>';
  });
  html=html.replace(/<link\b[^>]*href="\/(?:winter-home|winter-theme)\.css[^"\s]*"[^>]*>\n?/g,'');
  html=html.replace(/<script\b[^>]*src="\/autumn-effects\.js[^"\s]*"[^>]*><\/script>\n?/g,'');
  return html.replace('</head>','<link rel="stylesheet" href="/winter-theme.css?v=20261203-all-pages">\n<script defer data-gp-autumn-effects="1" src="/autumn-effects.js?v=20261203-all-pages"></script>\n</head>');
}
