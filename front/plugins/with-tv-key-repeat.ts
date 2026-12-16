import {
	addImports,
	appendContentsInsideDeclarationBlock,
} from "@expo/config-plugins/build/android/codeMod";
import { type ConfigPlugin, withMainActivity } from "expo/config-plugins";

// A held remote key repeats faster than the TV can render. Drop the repeats
// while JS is still busy with the previous one, like leanback does.
const code = `
  private var jsBusy = false
  private var lastKey = 0L
  private var probe = 0
  // when the last probe was posted to js, 0 once js ran it
  @Volatile private var pending = 0L

  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (event.action == KeyEvent.ACTION_DOWN && event.keyCode in KeyEvent.KEYCODE_DPAD_UP..KeyEvent.KEYCODE_DPAD_RIGHT) {
      // the first repeat always goes through, react-native needs it to detect long presses
      val waiting = pending != 0L && SystemClock.uptimeMillis() - pending >= 8
      if (event.repeatCount > 1 && (jsBusy || waiting) && event.eventTime - lastKey < 1000) return true
      lastKey = event.eventTime
      watchJs(++probe, 0)
    }
    return super.dispatchKeyEvent(event)
  }

  // a task posted to js once per frame: busy as soon as one waits, idle again once
  // 3 in a row ran right away
  private fun watchJs(id: Int, fast: Int) {
    val context = (application as ReactApplication).reactHost?.currentReactContext
    if (context == null) {
      jsBusy = false
      return
    }
    Choreographer.getInstance().postFrameCallback {
      val posted = SystemClock.uptimeMillis()
      pending = posted
      context.runOnJSQueueThread {
        val waited = SystemClock.uptimeMillis() - posted >= 8
        if (pending == posted) pending = 0L
        runOnUiThread {
          // the probe of an older key still saw js busy
          if (waited) jsBusy = true
          if (id != probe) return@runOnUiThread
          val streak = if (waited) 0 else fast + 1
          if (streak >= 3) jsBusy = false else watchJs(id, streak)
        }
      }
    }
  }
`;

export const withTvKeyRepeat: ConfigPlugin = (config) =>
	withMainActivity(config, (config) => {
		const contents = config.modResults.contents;
		if (contents.includes("watchJs")) return config;
		if (contents.includes("dispatchKeyEvent"))
			throw new Error(
				"withTvKeyRepeat: MainActivity already overrides dispatchKeyEvent",
			);
		config.modResults.contents = appendContentsInsideDeclarationBlock(
			addImports(
				contents,
				[
					"android.os.SystemClock",
					"android.view.Choreographer",
					"android.view.KeyEvent",
					"com.facebook.react.ReactApplication",
				],
				false,
			),
			"class MainActivity",
			code,
		);
		return config;
	});

export default withTvKeyRepeat;
