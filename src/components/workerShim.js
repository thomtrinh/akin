// The dev server's hot reload expects a page; give a worker the few names it looks for.
if (typeof window === 'undefined') self.window = self;
self.$RefreshReg$ ||= () => {};
self.$RefreshSig$ ||= () => (type) => type;
