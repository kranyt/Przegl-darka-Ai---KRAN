package pl.kran.blokada

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Outline
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RuntimeShader
import android.os.SystemClock
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.widget.FrameLayout
import android.widget.TextView
import kotlin.math.min

fun View.dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

/** Widok, pod którym [GlassLayout] rysuje szklaną taflę. */
interface Glass {
    val glassRadius: Float
}

/**
 * Tło w stylu liquid glass. Jeden shader rysuje kolorowe, płynące tło oraz szkło pod każdym
 * widokiem [Glass]: załamanie światła przy krawędzi, rozszczepienie barw i odblask.
 */
class GlassLayout(context: Context) : FrameLayout(context) {
    private class Pane(val view: View) {
        var press = 0f
    }

    private val shader = RuntimeShader(SHADER)
    private val paint = Paint().apply { shader = this@GlassLayout.shader }
    private val panes = ArrayList<Pane>()
    private val rects = FloatArray(MAX * 4)
    private val info = FloatArray(MAX * 2)
    private val r = Rect()
    private val animate = ValueAnimator.areAnimatorsEnabled()
    private val start = SystemClock.uptimeMillis()

    init {
        setWillNotDraw(false)
    }

    /** Wywołaj po dodaniu wszystkich widoków. */
    fun collectGlass() {
        panes.clear()
        fun walk(g: ViewGroup) {
            for (i in 0 until g.childCount) {
                val c = g.getChildAt(i)
                if (c is Glass) panes += Pane(c)
                if (c is ViewGroup) walk(c)
            }
        }
        walk(this)
        check(panes.size <= MAX) { "Za dużo szklanych widoków" }
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        val density = resources.displayMetrics.density
        var n = 0
        for (pane in panes) {
            val v = pane.view
            if (!v.isShown || v.width == 0) continue
            val target = if (v.isPressed) 1f else 0f
            pane.press = if (animate) pane.press + (target - pane.press) * 0.25f else target
            r.set(0, 0, v.width, v.height)
            offsetDescendantRectToMyCoords(v, r)
            val grow = pane.press * 4 * density
            rects[n * 4] = r.exactCenterX()
            rects[n * 4 + 1] = r.exactCenterY()
            rects[n * 4 + 2] = r.width() / 2f + grow
            rects[n * 4 + 3] = r.height() / 2f + grow
            info[n * 2] = min((v as Glass).glassRadius, min(r.width(), r.height()) / 2f) + grow
            info[n * 2 + 1] = pane.press
            n++
        }
        shader.setFloatUniform("size", width.toFloat(), height.toFloat())
        shader.setFloatUniform("dp", density)
        shader.setFloatUniform("time", if (animate) (SystemClock.uptimeMillis() - start) / 1000f else 0f)
        shader.setIntUniform("count", n)
        shader.setFloatUniform("rect", rects)
        shader.setFloatUniform("info", info)
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), paint)
        if (animate) postInvalidateOnAnimation()
    }

    private companion object {
        const val MAX = 16
        const val SHADER = """
            uniform float2 size;
            uniform float dp;
            uniform float time;
            uniform int count;
            uniform float4 rect[16];
            uniform float2 info[16];

            float blob(float2 p, float2 c, float r) {
                float2 d = p - c;
                return exp(-dot(d, d) / (r * r));
            }

            half3 bg(float2 xy) {
                float2 p = xy / size.x;
                float h = size.y / size.x;
                float t = time * 0.25;
                half3 c = mix(half3(0.05, 0.07, 0.24), half3(0.12, 0.03, 0.22), half(p.y / h));
                c += half3(0.00, 0.38, 0.62) * half(blob(p, float2(0.15 + 0.12 * sin(t), 0.20 * h), 0.55));
                c += half3(0.48, 0.10, 0.52) * half(blob(p, float2(0.95 + 0.10 * cos(t * 1.3), 0.38 * h), 0.50));
                c += half3(0.52, 0.20, 0.06) * half(blob(p, float2(0.12 + 0.10 * cos(t), 0.70 * h), 0.42));
                c += half3(0.05, 0.22, 0.62) * half(blob(p, float2(0.80 + 0.12 * sin(t * 1.1), 0.88 * h), 0.55));
                float w = sin(p.x * 5.0 + 2.2 * sin(p.y * 3.0 + t) + p.y * 4.0 - t);
                c += half3(0.10, 0.11, 0.16) * half(smoothstep(0.55, 1.0, w));
                return c;
            }

            float sdf(float2 p, float2 b, float r) {
                float2 q = abs(p) - b + r;
                return length(max(q, float2(0.0))) + min(max(q.x, q.y), 0.0) - r;
            }

            half4 main(float2 xy) {
                half3 col = bg(xy);
                for (int i = 0; i < 16; i++) {
                    if (i >= count) break;
                    float2 p = xy - rect[i].xy;
                    float2 b = rect[i].zw;
                    float rad = info[i].x;
                    float d = sdf(p, b, rad);
                    if (d > 24.0 * dp) continue;

                    float sh = max(sdf(p - float2(0.0, 5.0 * dp), b, rad), 0.0);
                    half3 outside = col * half(1.0 - 0.30 * exp(-sh / (7.0 * dp)));
                    if (d > 1.0) { col = outside; continue; }

                    float2 e = float2(1.0, 0.0);
                    float2 n = float2(sdf(p + e.xy, b, rad) - sdf(p - e.xy, b, rad),
                                      sdf(p + e.yx, b, rad) - sdf(p - e.yx, b, rad));
                    n = n / max(length(n), 0.001);

                    float k = clamp(1.0 + d / (20.0 * dp), 0.0, 1.0);
                    float bend = (1.0 - sqrt(max(1.0 - k * k, 0.0))) * 90.0 * dp;
                    half3 g;
                    g.r = bg(xy - n * bend * 1.18).r;
                    g.g = bg(xy - n * bend).g;
                    g.b = bg(xy - n * bend * 0.82).b;

                    float press = info[i].y;
                    g = mix(g, half3(1.0), half(0.09 + 0.16 * press));
                    g += half3(0.07) * half(1.0 - smoothstep(-b.y, b.y * 0.4, p.y));
                    float facing = dot(n, normalize(float2(-0.5, -0.86)));
                    float light = 0.16 + 0.74 * facing * facing;
                    g += half3(half(light * smoothstep(-1.8 * dp, -0.3 * dp, d)));
                    g += half3(half(0.16 * k * k * max(facing, 0.0)));
                    col = mix(outside, g, half(clamp(0.5 - d, 0.0, 1.0)));
                }
                return half4(clamp(col, half3(0.0), half3(1.0)), 1.0);
            }
        """
    }
}

open class GlassPanel(context: Context, radiusDp: Int) : FrameLayout(context), Glass {
    override val glassRadius = dp(radiusDp).toFloat()

    init {
        clipToOutline = true
        outlineProvider = object : ViewOutlineProvider() {
            override fun getOutline(view: View, outline: Outline) =
                outline.setRoundRect(0, 0, view.width, view.height, glassRadius)
        }
    }
}

class GlassButton(context: Context, label: String, sizeSp: Float, onClick: () -> Unit) :
    TextView(context), Glass {
    override val glassRadius = 1e4f // pełne zaokrąglenie

    init {
        text = label
        textSize = sizeSp
        setTextColor(Color.WHITE)
        gravity = Gravity.CENTER
        isClickable = true
        isFocusable = true
        setOnClickListener { onClick() }
    }

    override fun getAccessibilityClassName(): CharSequence = "android.widget.Button"

    override fun drawableStateChanged() {
        super.drawableStateChanged()
        rootView?.findViewById<View>(R.id.glass_root)?.invalidate()
    }
}

/** Cztery kropki pokazujące, ile cyfr już wpisano. */
class PinDots(context: Context) : View(context) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    var filled = 0
        set(value) {
            field = value
            contentDescription = "Wpisano $value z 4 cyfr"
            invalidate()
        }

    override fun onDraw(canvas: Canvas) {
        val gap = dp(28).toFloat()
        for (i in 0 until 4) {
            paint.color = if (i < filled) Color.WHITE else 0x55FFFFFF
            canvas.drawCircle(width / 2f + (i - 1.5f) * gap, height / 2f, dp(if (i < filled) 7 else 6).toFloat(), paint)
        }
    }
}
