<!doctype html>
<html lang="en-GB">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="csrf-token" content="{{ csrf_token() }}" />
    <title>{{ $seo['title'] ?? 'Home365AI — Home Bills, Marketplace, Services, Family & Community Portal' }}</title>
    <meta name="description" content="{{ $seo['description'] ?? 'UK household bills savings, government benefits, job-loss support, consumer rights, cars & homes gallery, and vetted local traders.' }}" />
    @if(!empty($seo['canonical']))
      <link rel="canonical" href="{{ $seo['canonical'] }}" />
      <meta property="og:url" content="{{ $seo['canonical'] }}" />
    @endif
    <meta property="og:type" content="website" />
    <meta property="og:title" content="{{ $seo['title'] ?? 'Home365AI' }}" />
    <meta property="og:description" content="{{ $seo['description'] ?? '' }}" />
    @if(!empty($seo['ogImage']))
      <meta property="og:image" content="{{ $seo['ogImage'] }}" />
    @endif
    @if(!empty($seo['jsonLd']))
      <script type="application/ld+json">{!! json_encode($seo['jsonLd'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
    @endif
    @foreach($cssFiles as $css)
      <link rel="stylesheet" href="{{ $css }}" />
    @endforeach
  </head>
  <body>
    <div id="root">
      <noscript>
        <main style="max-width:720px;margin:40px auto;padding:20px;font-family:Georgia,serif;">
          <h1>{{ $seo['ssrHeadline'] ?? 'Home365AI' }}</h1>
          <p>{{ $seo['ssrSummary'] ?? '' }}</p>
        </main>
      </noscript>
    </div>
    @if($jsFile)
      <script type="module" src="{{ $jsFile }}"></script>
    @endif
  </body>
</html>
