// LAZY VIDEO: videos only play (and load) when they are on the screen.
// Use it on a <video> like this (no "autoplay"):
//   <video src="data/FILE.mp4" muted loop playsinline preload="metadata" data-lazy></video>
// preload="metadata" = only the size and length are loaded at first (a few KB),
// so the layout doesn't jump. The rest loads once the video comes close to the screen.
// Off the screen the video pauses, so only the visible ones use the internet connection.

(function () {
    const videos = document.querySelectorAll('video[data-lazy]');

    // very old browsers: just play everything
    if (!('IntersectionObserver' in window)) {
        videos.forEach(v => v.play().catch(() => {}));
        return;
    }

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            const video = entry.target;
            if (entry.isIntersecting) {
                video.play().catch(() => {});   // starts loading + playing
            } else {
                video.pause();
            }
        });
    }, {
        rootMargin: '300px 0px'   // start 300px before the video scrolls into view
    });

    videos.forEach(v => observer.observe(v));
})();
