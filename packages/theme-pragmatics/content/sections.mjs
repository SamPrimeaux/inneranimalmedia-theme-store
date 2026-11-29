// Pragmatics section definitions. One entry per editable section.
//
// A definition is the contract between the theme and the editor:
//   fields  -> what the person can change in the section panel
//   blocks  -> repeatable items (name -> { label, max, fields })
//   html    -> the markup, with {{field}} placeholders
//
// Template tags (resolved by scripts/build.mjs):
//   {{field}}               escaped field value        data-f="field"  marks the element the editor binds to
//   {{#each list}}..{{/each}}   repeat a block list      {{@n}} / {{@nn}}  1-based and zero-padded index
//   {{#is field value}}..{{/is}}  conditional on a select value
//   {{@section}} {{@block}}  editor hooks              {{@theme}}  dark|light, derived from the tone
//   {{>mock field}} {{>phone field}}  abstract UI frames (no words, no colours of their own)
//
// Nothing here names a person, brand or customer, and nothing here is a colour: colours come from
// the tone a section selects, and tones come from the theme tokens.

const text = (key, label, def = '', group = 'Content') => ({ key, label, type: 'text', group, default: def });
const area = (key, label, def = '', group = 'Content') => ({ key, label, type: 'textarea', group, default: def });
const link = (key, label, def = '#', group = 'Actions') => ({ key, label, type: 'link', group, default: def });
const select = (key, label, options, def, group = 'Style') => ({ key, label, type: 'select', group, options, default: def ?? options[0] });
const TONES = ['neutral', 'dark', 'a', 'b', 'c'];
const BLOCK_TONES = ['none', 'neutral', 'dark', 'a', 'b', 'c'];
const SHAPES = ['orbs', 'ring', 'pills'];
const MOCKS = ['site', 'dash', 'store', 'list', 'form', 'canvas', 'cad'];
const tone = (def = 'neutral', options = TONES) => select('tone', 'Tone', options, def);
const shape = (def = 'orbs') => select('scene_shape', 'Scene shape', SHAPES, def);
const seed = (def = '1') => text('scene_seed', 'Scene variation', def, 'Style');

export const SECTIONS = [
  {
    key: 'site-header', label: 'Site header', zone: 'HEADER',
    fields: [text('brand', 'Brand name', 'Pragmatics'), link('brand_href', 'Brand link', 'index.html'), text('menu_label', 'Menu button label', 'Menu'), text('close_label', 'Close button label', 'Close')],
    blocks: { links: { label: 'Navigation link', max: 8, fields: [text('label', 'Label'), link('href', 'Destination')] } },
    html: `<header class="site-header" id="hdr" {{@section}}><div class="container hbar"><a href="{{brand_href}}" class="brand" data-f="brand_href"><span class="mark"></span><span data-f="brand">{{brand}}</span></a><nav class="main" aria-label="Primary">{{#each links}}<a class="link-line" href="{{href}}" data-nav="{{href}}" data-f="href" {{@block}}><span data-f="label">{{label}}</span></a>{{/each}}</nav><button class="menu-btn" id="menuBtn" type="button" aria-expanded="false" aria-controls="overlay" data-open="{{menu_label}}" data-close="{{close_label}}" data-f="menu_label">{{menu_label}}</button></div></header><div class="overlay" id="overlay" aria-hidden="true">{{#each links}}<a href="{{href}}">{{label}}</a>{{/each}}</div>`
  },
  {
    key: 'site-footer', label: 'Site footer', zone: 'FOOTER',
    fields: [area('cta_text', 'Closing statement', 'Let us build the next one.'), text('cta_label', 'Closing link label', 'Start a project'), link('cta_href', 'Closing link', 'contact.html'), text('explore_heading', 'First column heading', 'Explore'), text('elsewhere_heading', 'Second column heading', 'Elsewhere'), text('legal', 'Legal line', 'Your studio, your city'), text('copyright', 'Copyright label', 'Copyright')],
    blocks: {
      explore: { label: 'First column link', max: 8, fields: [text('label', 'Label'), link('href', 'Destination')] },
      elsewhere: { label: 'Second column link', max: 8, fields: [text('label', 'Label'), link('href', 'Destination')] }
    },
    html: `<footer class="tone-dark" data-header-theme="dark" {{@section}}><div class="container"><div class="fgrid"><div><p class="t-display" data-f="cta_text">{{cta_text}}</p><a class="btn link-line" href="{{cta_href}}" data-f="cta_href"><span data-f="cta_label">{{cta_label}}</span> <span class="arr">&rarr;</span></a></div><div><h4 data-f="explore_heading">{{explore_heading}}</h4><ul>{{#each explore}}<li {{@block}}><a class="link-line" href="{{href}}" data-f="href"><span data-f="label">{{label}}</span></a></li>{{/each}}</ul></div><div><h4 data-f="elsewhere_heading">{{elsewhere_heading}}</h4><ul>{{#each elsewhere}}<li {{@block}}><a class="link-line" href="{{href}}" data-f="href"><span data-f="label">{{label}}</span></a></li>{{/each}}</ul></div></div><div class="legal"><span data-f="legal">{{legal}}</span><span>{{copyright}} <span data-year></span></span></div></div></footer>`
  },
  {
    key: 'page-head', label: 'Page heading', zone: 'BODY',
    fields: [text('eyebrow', 'Eyebrow', 'Section'), text('heading', 'Heading', 'Page heading'), area('lead', 'Intro', '')],
    blocks: {},
    html: `<section class="page-head" data-header-theme="light" {{@section}}><div class="container"><p class="eyebrow" data-f="eyebrow">{{eyebrow}}</p><h1 class="t-display-xl" style="margin-top:16px" data-f="heading">{{heading}}</h1><p class="t-lead muted" style="margin-top:24px;max-width:640px" data-f="lead">{{lead}}</p></div></section>`
  },
  {
    key: 'hero-statement', label: 'Hero statement', zone: 'BODY',
    fields: [text('heading', 'Statement', 'One clear sentence about what you do and who it is for.'), area('sub', 'Supporting line', 'A second sentence that adds the proof or the promise.'), text('cta_label', 'Link label', 'See the work'), link('cta_href', 'Link', 'work.html'), seed('5')],
    blocks: {},
    html: `<section class="hero tone-neutral" data-header-theme="light" {{@section}}><div class="hero-field" aria-hidden="true"><canvas data-scene data-shape="hero" data-seed="{{scene_seed}}"></canvas></div><div class="container"><h1 class="t-display-xl" data-f="heading" data-reveal>{{heading}}</h1><p class="t-lead sub" data-f="sub" data-reveal>{{sub}}</p><a class="btn link-line" href="{{cta_href}}" data-f="cta_href" data-reveal><span data-f="cta_label">{{cta_label}}</span> <span class="arr">&rarr;</span></a></div></section>`
  },
  {
    key: 'work-index', label: 'Work index', zone: 'BODY',
    fields: [text('eyebrow', 'Eyebrow', 'Selected work'), text('heading', 'Heading', 'Work we are proud of.'), text('filter_all', 'Filter: all label', 'All'), text('view_label', 'Row link label', 'View case study')],
    blocks: { items: { label: 'Work item', max: 24, fields: [text('title', 'Title'), text('outcome', 'One-line outcome'), text('tags', 'Tags (comma separated)'), link('href', 'Case study page'), tone('a', TONES), shape(), seed()] } },
    html: `<section class="sec" data-header-theme="light" {{@section}}><div class="container"><div class="head" data-reveal><p class="eyebrow" data-f="eyebrow">{{eyebrow}}</p><h2 class="t-display" data-f="heading">{{heading}}</h2></div><div class="tabs" data-tabs data-all="{{filter_all}}"></div><div class="rows" id="rows">{{#each items}}<a class="row" href="{{href}}" data-f="href" data-tags="{{tags}}" data-tone="{{tone}}" data-shape="{{scene_shape}}" data-seed="{{scene_seed}}" data-reveal {{@block}}><h3 class="t-heading" data-f="title">{{title}}</h3><p class="t-body muted" data-f="outcome">{{outcome}}</p><p class="tags" data-f="tags">{{tags}}</p><span class="go"><span>{{view_label}}</span> <span class="arr">&rarr;</span></span></a>{{/each}}</div></div></section>`
  },
  {
    key: 'service-tiles', label: 'Service tiles', zone: 'BODY',
    fields: [text('eyebrow', 'Eyebrow', 'What we do'), text('heading', 'Heading', 'Services, in plain words.'), tone('neutral', ['neutral', 'dark'])],
    blocks: { tiles: { label: 'Service tile', max: 9, fields: [text('title', 'Title'), area('text', 'Description'), tone('a', TONES), shape(), seed()] } },
    html: `<section class="sec {{#is tone dark}}tone-dark{{/is}}" data-header-theme="{{@theme}}" {{@section}}><div class="container"><div class="head" data-reveal><p class="eyebrow" data-f="eyebrow">{{eyebrow}}</p><h2 class="t-display" data-f="heading">{{heading}}</h2></div><div class="tiles">{{#each tiles}}<article class="tile" data-reveal {{@block}}><div class="art tone-{{tone}}"><canvas data-scene data-shape="{{scene_shape}}" data-seed="{{scene_seed}}" role="img" aria-label="Abstract illustration"></canvas></div><h3 class="t-heading"><span data-f="title">{{title}}</span><span class="n">{{@nn}}</span></h3><p class="t-body muted" data-f="text">{{text}}</p></article>{{/each}}</div></div></section>`
  },
  {
    key: 'logo-wall', label: 'Client wall', zone: 'BODY',
    fields: [text('eyebrow', 'Eyebrow', 'Trusted by'), text('heading', 'Heading', '')],
    blocks: { logos: { label: 'Client name', max: 16, fields: [text('label', 'Name')] } },
    html: `<section class="sec-text" data-header-theme="light" {{@section}}><div class="container"><div class="logo-wall-head" data-reveal><p class="eyebrow" data-f="eyebrow">{{eyebrow}}</p></div><div class="wall" data-reveal>{{#each logos}}<div {{@block}}><span data-f="label">{{label}}</span></div>{{/each}}</div></div></section>`
  },
  {
    key: 'feature-split', label: 'Feature with scene', zone: 'BODY',
    fields: [text('eyebrow', 'Eyebrow', 'Platform'), text('heading', 'Heading', 'A feature worth a closer look.'), area('body', 'Body', 'Two or three sentences that explain the idea and why it matters.'), text('link_label', 'Link label', 'Learn more'), link('link_href', 'Link', 'about.html'), tone('neutral', TONES), shape('ring'), seed('9')],
    blocks: {},
    html: `<section class="sec alt" data-header-theme="light" {{@section}}><div class="container feature"><div data-reveal><p class="eyebrow" data-f="eyebrow">{{eyebrow}}</p><h2 class="t-display" style="margin-top:12px" data-f="heading">{{heading}}</h2><p class="t-lead muted" style="margin-top:20px;max-width:520px" data-f="body">{{body}}</p><a class="btn link-line" href="{{link_href}}" data-f="link_href"><span data-f="link_label">{{link_label}}</span> <span class="arr">&rarr;</span></a></div><div class="art tone-{{tone}}" data-reveal><canvas data-scene data-shape="{{scene_shape}}" data-seed="{{scene_seed}}" role="img" aria-label="Abstract illustration"></canvas></div></div></section>`
  },
  {
    key: 'statement', label: 'Statement', zone: 'BODY',
    fields: [text('eyebrow', 'Eyebrow', 'Approach'), area('text', 'Statement', 'A paragraph that says how you work, in the voice you want clients to hear.'), tone('dark', TONES)],
    blocks: {},
    html: `<section class="sec tone-{{tone}}" data-header-theme="{{@theme}}" {{@section}}><div class="container" data-reveal><p class="eyebrow" data-f="eyebrow">{{eyebrow}}</p><p class="t-display" style="margin-top:16px;max-width:1100px" data-f="text">{{text}}</p></div></section>`
  },
  {
    key: 'value-columns', label: 'Value columns', zone: 'BODY',
    fields: [text('heading', 'Heading', 'How we work.')],
    blocks: { cols: { label: 'Column', max: 6, fields: [text('title', 'Title'), area('text', 'Text')] } },
    html: `<section class="sec" data-header-theme="light" {{@section}}><div class="container"><div class="head" data-reveal><h2 class="t-display" data-f="heading">{{heading}}</h2></div><div class="cols">{{#each cols}}<div class="col" data-reveal {{@block}}><h3 class="t-subheading" data-f="title">{{title}}</h3><p class="t-body muted" data-f="text">{{text}}</p></div>{{/each}}</div></div></section>`
  },
  {
    key: 'capability-list', label: 'Capability list', zone: 'BODY',
    fields: [text('heading', 'Heading', 'Capabilities.')],
    blocks: { rows: { label: 'Capability', max: 16, fields: [text('title', 'Title'), area('text', 'Description'), text('tags', 'Tags')] } },
    html: `<section class="sec" data-header-theme="light" {{@section}}><div class="container"><div class="head" data-reveal><h2 class="t-display" data-f="heading">{{heading}}</h2></div><div>{{#each rows}}<div class="cap" data-reveal {{@block}}><h3 class="t-heading" data-f="title">{{title}}</h3><p class="t-body muted" data-f="text">{{text}}</p><p class="tags" data-f="tags">{{tags}}</p></div>{{/each}}</div></div></section>`
  },
  {
    key: 'product-list', label: 'Product list', zone: 'BODY',
    fields: [text('eyebrow', 'Eyebrow', 'Products'), text('heading', 'Heading', 'Things we make and sell.')],
    blocks: { products: { label: 'Product', max: 12, fields: [text('name', 'Name'), area('text', 'Description'), text('label', 'Link label'), link('href', 'Link')] } },
    html: `<section class="sec tone-dark" data-header-theme="dark" {{@section}}><div class="container"><div class="head" data-reveal><p class="eyebrow" data-f="eyebrow">{{eyebrow}}</p><h2 class="t-display" data-f="heading">{{heading}}</h2></div><div>{{#each products}}<div class="prod" data-reveal {{@block}}><h3 class="t-heading" data-f="name">{{name}}</h3><p class="t-body muted" data-f="text">{{text}}</p><a class="link-line" href="{{href}}" data-f="href"><span data-f="label">{{label}}</span></a></div>{{/each}}</div></div></section>`
  },
  {
    key: 'faq', label: 'Questions', zone: 'BODY',
    fields: [text('eyebrow', 'Eyebrow', 'Questions'), text('heading', 'Heading', 'Before you write to us.')],
    blocks: { questions: { label: 'Question', max: 16, fields: [text('question', 'Question'), area('answer', 'Answer')] } },
    html: `<section class="sec" data-header-theme="light" {{@section}}><div class="container"><div class="head" data-reveal><p class="eyebrow" data-f="eyebrow">{{eyebrow}}</p><h2 class="t-display" data-f="heading">{{heading}}</h2></div><div class="faq" data-reveal>{{#each questions}}<div {{@block}}><button type="button" id="q{{@n}}" aria-expanded="false" aria-controls="a{{@n}}"><span class="t-subheading" data-f="question">{{question}}</span><span class="ic"></span></button><div class="ans" id="a{{@n}}" role="region" aria-labelledby="q{{@n}}"><div><p class="t-body" data-f="answer">{{answer}}</p></div></div></div>{{/each}}</div></div></section>`
  },
  {
    key: 'contact-form', label: 'Contact', zone: 'BODY',
    fields: [text('eyebrow', 'Eyebrow', 'Contact'), text('heading', 'Heading', 'Tell us what you want to make.'), area('lead', 'Intro', 'Write a few lines. We reply with questions and a written scope.'), area('details', 'Contact details', 'Your city\nhello@your-domain.example'), text('label_name', 'Name label', 'Your name'), text('label_need', 'Need label', 'What do you need'), text('label_msg', 'Message label', 'What are you making'), text('button', 'Button label', 'Copy brief'), text('msg_empty', 'Message when empty', 'Add a few lines about what you are making first.'), text('msg_ok', 'Message on success', 'Brief copied. Paste it into an email or message to us.'), text('msg_blocked', 'Message when copy is blocked', 'Copy was blocked here. Select your text and copy it by hand.'), text('mailto', 'Send to (optional email address)', '', 'Delivery')],
    blocks: { needs: { label: 'Option', max: 12, fields: [text('label', 'Label')] } },
    html: `<section class="sec alt" data-header-theme="light" {{@section}}><div class="container contact-grid"><div data-reveal><p class="eyebrow" data-f="eyebrow">{{eyebrow}}</p><h2 class="t-display" style="margin-top:12px" data-f="heading">{{heading}}</h2><p class="t-lead muted" style="margin-top:20px;max-width:480px" data-f="lead">{{lead}}</p><p class="t-body" style="margin-top:40px;white-space:pre-line" data-f="details">{{details}}</p></div><form id="brief" data-reveal data-empty="{{msg_empty}}" data-ok="{{msg_ok}}" data-blocked="{{msg_blocked}}" data-mailto="{{mailto}}" novalidate><label for="f-name"><span data-f="label_name">{{label_name}}</span><input id="f-name" name="name" autocomplete="name"></label><label for="f-need"><span data-f="label_need">{{label_need}}</span><select id="f-need" name="need">{{#each needs}}<option {{@block}}>{{label}}</option>{{/each}}</select></label><label for="f-msg"><span data-f="label_msg">{{label_msg}}</span><textarea id="f-msg" name="msg"></textarea></label><button class="pill" type="submit"><span data-f="button">{{button}}</span> <span>&rarr;</span></button><p class="status" id="f-status" role="status"></p></form></div></section>`
  },
  {
    key: 'case-hero', label: 'Case study hero', zone: 'BODY',
    fields: [text('back_label', 'Back link label', 'All work'), link('back_href', 'Back link', 'work.html'), text('client', 'Client', 'Client name'), text('subtitle', 'Subtitle', 'One line on what was made.'), area('desc', 'Description', 'Two or three sentences on the brief and the result.'), text('services_label', 'Services label', 'Services'), text('visit_label', 'Visit link label', 'Visit site'), link('visit_href', 'Visit link', '#'), tone('a', TONES), shape(), seed()],
    blocks: { services: { label: 'Service', max: 8, fields: [text('label', 'Label')] } },
    html: `<section class="case-hero tone-{{tone}}" data-header-theme="{{@theme}}" {{@section}}><div class="container"><a class="crumb link-line" href="{{back_href}}" data-f="back_href">&larr; <span data-f="back_label">{{back_label}}</span></a><h1 class="t-display-xl" data-f="client">{{client}}</h1><p class="t-lead" style="margin-top:20px;opacity:.85;max-width:640px" data-f="subtitle">{{subtitle}}</p><div class="cv" style="margin-top:48px"><canvas data-scene data-shape="{{scene_shape}}" data-seed="{{scene_seed}}" role="img" aria-label="Abstract illustration"></canvas></div><div class="case-meta"><div><p class="eyebrow" style="color:inherit;opacity:.7" data-f="services_label">{{services_label}}</p><ul>{{#each services}}<li {{@block}}><span data-f="label">{{label}}</span></li>{{/each}}</ul><a class="link-line" href="{{visit_href}}" data-f="visit_href"><span data-f="visit_label">{{visit_label}}</span> &nearr;</a></div><p class="t-lead" data-f="desc">{{desc}}</p></div></div></section>`
  },
  {
    key: 'case-gallery', label: 'Case gallery', zone: 'BODY',
    fields: [tone('none', BLOCK_TONES), select('layout', 'Layout', ['g21', 'g3'], 'g21')],
    blocks: { items: { label: 'Image', max: 6, fields: [shape(), seed()] } },
    html: `<section class="blk tone-{{tone}}" data-header-theme="{{@theme}}" {{@section}}><div class="container"><div class="gal {{layout}}" data-reveal>{{#each items}}<div class="it" {{@block}}><canvas data-scene data-shape="{{scene_shape}}" data-seed="{{scene_seed}}" role="img" aria-label="Abstract illustration"></canvas></div>{{/each}}</div></div></section>`
  },
  {
    key: 'case-text', label: 'Case text', zone: 'BODY',
    fields: [text('heading', 'Heading', 'A short heading for this part of the story.'), area('body', 'Body', 'Two or three sentences. Say what was decided and why.'), tone('none', BLOCK_TONES)],
    blocks: {},
    html: `<section class="blk tone-{{tone}}" data-header-theme="{{@theme}}" {{@section}}><div class="container textblk" data-reveal><h2 class="t-display" data-f="heading">{{heading}}</h2><p class="t-lead muted" data-f="body">{{body}}</p></div></section>`
  },
  {
    key: 'case-media', label: 'Case interface frame', zone: 'BODY',
    fields: [select('mock', 'Interface', MOCKS, 'site'), tone('a', BLOCK_TONES), seed('3')],
    blocks: {},
    html: `<section class="blk pad-lg tone-{{tone}}" data-header-theme="{{@theme}}" {{@section}}><div class="container" data-reveal>{{>mock mock}}</div></section>`
  },
  {
    key: 'case-slider', label: 'Case slider', zone: 'BODY',
    fields: [tone('a', BLOCK_TONES), text('slider_label', 'Slider accessible name', 'Screens'), text('prev_label', 'Previous button name', 'Previous screen'), text('next_label', 'Next button name', 'Next screen')],
    blocks: { slides: { label: 'Slide', max: 8, fields: [text('caption', 'Caption'), select('mock', 'Interface', MOCKS, 'site')] } },
    html: `<section class="blk pad-lg tone-{{tone}}" data-header-theme="{{@theme}}" {{@section}}><div class="container" data-reveal><div class="slider" tabindex="0" aria-label="{{slider_label}}">{{#each slides}}<figure {{@block}}>{{>mock mock}}<figcaption data-f="caption">{{caption}}</figcaption></figure>{{/each}}</div><div class="sl-ctl"><button type="button" data-slide="-1" aria-label="{{prev_label}}">&larr;</button><button type="button" data-slide="1" aria-label="{{next_label}}">&rarr;</button></div></div></section>`
  },
  {
    key: 'case-devices', label: 'Case desktop and phone', zone: 'BODY',
    fields: [select('mock', 'Interface', MOCKS, 'site'), tone('a', BLOCK_TONES)],
    blocks: {},
    html: `<section class="blk pad-lg tone-{{tone}}" data-header-theme="{{@theme}}" {{@section}}><div class="container devs" data-reveal>{{>mock mock}}{{>phone mock}}</div></section>`
  },
  {
    key: 'case-next', label: 'Next case', zone: 'BODY',
    fields: [text('eyebrow', 'Eyebrow', 'Next case'), text('title', 'Next case title', 'Next client'), text('outcome', 'One-line outcome', ''), link('href', 'Next case page', 'work.html')],
    blocks: {},
    html: `<section class="tone-dark" data-header-theme="dark" {{@section}}><a class="next container" href="{{href}}" data-f="href"><p class="eyebrow" data-f="eyebrow">{{eyebrow}}</p><p class="t-display-xl" style="margin-top:20px" data-f="title">{{title}}</p><p class="t-lead muted" style="margin-top:12px" data-f="outcome">{{outcome}}</p></a></section>`
  },
  {
    key: 'not-found', label: 'Page not found', zone: 'BODY',
    fields: [text('heading', 'Heading', 'Page not found.'), text('link_label', 'Link label', 'Go home'), link('link_href', 'Link', 'index.html')],
    blocks: {},
    html: `<section class="not-found" data-header-theme="light" {{@section}}><div class="container"><h1 class="t-display-xl" data-f="heading">{{heading}}</h1><a class="btn link-line" href="{{link_href}}" data-f="link_href"><span data-f="link_label">{{link_label}}</span> <span class="arr">&rarr;</span></a></div></section>`
  }
];

export const TONE_THEME = { a: 'dark', c: 'dark', dark: 'dark', b: 'light', neutral: 'light', none: 'light' };
