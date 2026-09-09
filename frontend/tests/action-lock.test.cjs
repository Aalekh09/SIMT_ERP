const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const { test } = require('node:test');
function setup() {
    class Target {
        constructor() { this.listeners = {}; }
        addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
        removeEventListener(type, fn) { this.listeners[type] = this.listeners[type].filter(value => value !== fn); }
    }
    class Element extends Target {
        constructor(form = false) { super(); this.form = form; this.disabled = false; this.attrs = new Map(); this.buttons = []; }
        matches(selector) { return selector === 'form' && this.form; }
        querySelectorAll() { return this.buttons; }
        getAttribute(key) { return this.attrs.get(key) ?? null; }
        setAttribute(key, value) { this.attrs.set(key, value); }
        removeAttribute(key) { this.attrs.delete(key); }
    }
    const document = new Target();
    document.createElement = () => ({});
    document.head = {appendChild() {}};
    const code = fs.readFileSync(require('node:path').join(__dirname, '../js/auth.js'), 'utf8').split("    const TOKEN_KEY")[0];
    vm.runInNewContext(code.slice(0, code.lastIndexOf('(function () {')), {EventTarget: Target, Element, document});
    return {Element, document};
}
function event(target) { return {type: 'submit', target, currentTarget: target, preventDefault() {}, stopImmediatePropagation() {}}; }
test('double submissions run once, buttons restore after completion', async () => {
    const {Element} = setup();
    const form = new Element(true), button = new Element(), disabled = new Element();
    disabled.disabled = true;
    form.buttons = [button, disabled];
    let finish, calls = 0;
    form.addEventListener('submit', async () => { calls++; await new Promise(resolve => finish = resolve); });
    const handler = form.listeners.submit[0];
    const running = handler.call(form, event(form));
    assert.equal(button.disabled, true);
    assert.equal(button.getAttribute('aria-busy'), 'true');
    handler.call(form, event(form));
    assert.equal(calls, 1);
    finish(); await running;
    assert.equal(button.disabled, false);
    assert.equal(disabled.disabled, true);
    assert.equal(button.getAttribute('aria-busy'), null);
});
test('failed actions unlock for retry and listeners remain removable', async () => {
    const {Element} = setup();
    const form = new Element(true), button = new Element(); form.buttons = [button];
    const callback = async () => { throw new Error('request failed'); };
    form.addEventListener('submit', callback);
    await assert.rejects(form.listeners.submit[0].call(form, event(form)), /request failed/);
    assert.equal(button.disabled, false);
    form.removeEventListener('submit', callback);
    assert.equal(form.listeners.submit.length, 0);
});
test('property handlers unlock even when the handler manages its own button state', async () => {
    const {Element, document} = setup();
    const form = new Element(true), button = new Element(); form.buttons = [button];
    let finish;
    form.onsubmit = async () => {
        button.disabled = true;
        await new Promise(resolve => finish = resolve);
        button.disabled = false;
    };
    document.listeners.submit[0](event(form));
    const running = form.onsubmit(event(form));
    assert.equal(button.disabled, true);
    finish(); await running;
    assert.equal(button.disabled, false);
});
