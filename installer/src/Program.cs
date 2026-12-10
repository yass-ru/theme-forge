// Theme Forge installer: one window, one big button.
// Built with nothing but Windows' own .NET Framework, so it runs on any Windows 10 or 11 PC
// without installing anything first.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Effects;
using Microsoft.Win32;
using WPath = System.Windows.Shapes.Path;
using Ellipse = System.Windows.Shapes.Ellipse;

[assembly: AssemblyTitle("Theme Forge Installer")]
[assembly: AssemblyProduct("Theme Forge")]
[assembly: AssemblyDescription("Installs the ThemeEngine for Discord, so Theme Forge themes get 3D, sparkles and sounds.")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace ThemeForge
{
    public static class Program
    {
        public const string Version = "1.0.0";

        [DllImport("kernel32.dll")] static extern bool AttachConsole(int pid);

        [STAThread]
        public static int Main(string[] args)
        {
            var list = args.ToList();
            Func<string, string> value = name =>
            {
                var i = list.IndexOf(name);
                return i >= 0 && i + 1 < list.Count ? list[i + 1] : null;
            };

            var installer = new Installer();
            if (value("--root") != null) installer.RootOverride = value("--root");
            if (value("--home") != null) installer.Home = value("--home");
            if (list.Contains("--no-kill")) installer.KillProcesses = false;
            if (list.Contains("--no-register")) installer.Register = false;

            // without a window: for testing, and for "Uninstall" in Windows' Apps & features
            var headless = list.Contains("--status") || list.Contains("--silent");
            if (headless)
            {
                AttachConsole(-1);
                var logPath = value("--log");
                Action<string> log = line =>
                {
                    Console.WriteLine(line);
                    if (logPath != null) File.AppendAllText(logPath, line + Environment.NewLine);
                };
                installer.Log = log;
                try
                {
                    var found = installer.FindDiscord();
                    if (list.Contains("--install")) installer.Install(found, (i, s) => log("step " + i + ": " + s));
                    else if (list.Contains("--uninstall")) installer.Uninstall(found, (i, s) => log("step " + i + ": " + s));
                    foreach (var d in found) log(d.Name + " | " + d.State + " | " + (d.PatchTarget ?? "-") + " | " + d.LatestAppDir());
                    if (found.Count == 0) log("no Discord found");
                    return 0;
                }
                catch (Exception e)
                {
                    log("error: " + e);
                    return 1;
                }
            }

            var app = new Application { ShutdownMode = ShutdownMode.OnMainWindowClose };
            if (list.Contains("--light")) Palette.Force = false;
            if (list.Contains("--dark")) Palette.Force = true;
            var snap = value("--snap");
            if (snap != null)
            {
                MainWindow.NoAnim = true;
                var w = new MainWindow(installer, false) { Left = -20000, ShowInTaskbar = false, ShowActivated = false };
                w.Loaded += (s, e) => { w.Snap(snap); w.Close(); };
                app.Run(w);
                return 0;
            }
            var window = new MainWindow(installer, list.Contains("--uninstall"));
            app.Run(window);
            return 0;
        }
    }

    /// <summary>Light or dark, following Windows.</summary>
    class Palette
    {
        public bool Dark;
        public Brush Bg, Card, CardLine, Text, Text2, Text3, Blue, BlueHover, Green, Red, Track, PillBg, Soft, SoftHover, RedSoft;

        public static bool? Force;

        public static Palette ForSystem()
        {
            var dark = false;
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize"))
                {
                    var v = key == null ? null : key.GetValue("AppsUseLightTheme");
                    dark = v is int && (int)v == 0;
                }
            }
            catch { }
            if (Force.HasValue) dark = Force.Value;
            Func<string, Brush> b = hex =>
            {
                var brush = new SolidColorBrush((Color)ColorConverter.ConvertFromString(hex));
                brush.Freeze();
                return brush;
            };
            return dark
                ? new Palette { Dark = true, Bg = b("#161618"), Card = b("#232326"), CardLine = b("#14FFFFFF"), Text = b("#F5F5F7"), Text2 = b("#A1A1A6"), Text3 = b("#6E6E73"), Blue = b("#0A84FF"), BlueHover = b("#409CFF"), Green = b("#30D158"), Red = b("#FF453A"), Track = b("#3A3A3C"), PillBg = b("#2C2C2E"), Soft = b("#2C2C2E"), SoftHover = b("#3A3A3C"), RedSoft = b("#3B1E1E") }
                : new Palette { Dark = false, Bg = b("#F5F5F7"), Card = b("#FFFFFF"), CardLine = b("#14000000"), Text = b("#1D1D1F"), Text2 = b("#6E6E73"), Text3 = b("#8E8E93"), Blue = b("#0071E3"), BlueHover = b("#0077ED"), Green = b("#28A745"), Red = b("#E5383B"), Track = b("#E8E8ED"), PillBg = b("#F2F2F5"), Soft = b("#E8E8ED"), SoftHover = b("#DCDCE1"), RedSoft = b("#FDE4E4") };
        }
    }

    public class MainWindow : Window
    {
        readonly Installer installer;
        readonly Palette p = Palette.ForSystem();
        readonly Grid host = new Grid();
        List<DiscordInstall> found = new List<DiscordInstall>();
        bool busy;
        public static bool NoAnim;

        static readonly FontFamily Font = new FontFamily("Segoe UI Variable Display, Segoe UI");
        static readonly FontFamily TextFont = new FontFamily("Segoe UI Variable Text, Segoe UI");

        public MainWindow(Installer installer, bool startWithUninstall)
        {
            this.installer = installer;
            Title = "Theme Forge";
            Width = 520;
            Height = 640;
            ResizeMode = ResizeMode.CanMinimize;
            WindowStartupLocation = NoAnim ? WindowStartupLocation.Manual : WindowStartupLocation.CenterScreen;
            Background = p.Bg;
            FontFamily = TextFont;
            UseLayoutRounding = true;
            TextOptions.SetTextFormattingMode(this, TextFormattingMode.Display);
            Icon = Imaging.CreateBitmapSourceFromHIcon(System.Drawing.Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location).Handle, Int32Rect.Empty, System.Windows.Media.Imaging.BitmapSizeOptions.FromEmptyOptions());
            Content = host;
            SourceInitialized += (s, e) => DarkTitleBar();
            Closing += (s, e) => { if (busy) e.Cancel = true; };
            Loaded += (s, e) =>
            {
                if (NoAnim) return;
                Refresh();
                if (startWithUninstall && found.Any(d => d.State == PatchState.Ours)) ConfirmUninstall();
            };
        }

        [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

        void DarkTitleBar()
        {
            try
            {
                var hwnd = new WindowInteropHelper(this).Handle;
                var on = p.Dark ? 1 : 0;
                DwmSetWindowAttribute(hwnd, 20, ref on, sizeof(int));
                // the title bar in the same colour as the window
                var color = ((SolidColorBrush)p.Bg).Color;
                var bgr = color.R | (color.G << 8) | (color.B << 16);
                DwmSetWindowAttribute(hwnd, 35, ref bgr, sizeof(int));
            }
            catch { }
        }

        // ---------- building blocks ----------

        TextBlock Label(string text, double size, Brush color, FontWeight weight, TextAlignment align = TextAlignment.Left)
        {
            return new TextBlock { Text = text, FontSize = size, Foreground = color, FontWeight = weight, TextAlignment = align, TextWrapping = TextWrapping.Wrap, FontFamily = size >= 20 ? Font : TextFont };
        }

        FrameworkElement Logo(double size)
        {
            var gradient = new LinearGradientBrush { StartPoint = new Point(0, 0), EndPoint = new Point(1, 1) };
            gradient.GradientStops.Add(new GradientStop((Color)ColorConverter.ConvertFromString("#7C5CFF"), 0));
            gradient.GradientStops.Add(new GradientStop((Color)ColorConverter.ConvertFromString("#FF5CA8"), 0.55));
            gradient.GradientStops.Add(new GradientStop((Color)ColorConverter.ConvertFromString("#FFB347"), 1));
            var t = new TextBlock { Text = "T", FontSize = size * 0.56, FontWeight = FontWeights.Bold, Foreground = Brushes.White, FontFamily = Font, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(0, 0, 0, size * 0.04) };
            return new Border
            {
                Width = size,
                Height = size,
                CornerRadius = new CornerRadius(size * 0.26),
                Background = gradient,
                Child = t,
                HorizontalAlignment = HorizontalAlignment.Center,
                Effect = new DropShadowEffect { BlurRadius = 24, ShadowDepth = 6, Direction = 270, Opacity = 0.28, Color = (Color)ColorConverter.ConvertFromString("#7C5CFF") }
            };
        }

        Button PillButton(string text, Brush bg, Brush hover, Brush fg, double height = 46)
        {
            var label = new TextBlock { Text = text, FontSize = 15, FontWeight = FontWeights.SemiBold, Foreground = fg, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center };
            var border = new Border { CornerRadius = new CornerRadius(height / 2), Background = bg, Height = height, Child = label, RenderTransformOrigin = new Point(0.5, 0.5), RenderTransform = new ScaleTransform(1, 1) };
            var button = new Button { Content = border, Cursor = Cursors.Hand, Template = BareTemplate(), Focusable = true };
            button.MouseEnter += (s, e) => border.Background = hover;
            button.MouseLeave += (s, e) => border.Background = bg;
            button.PreviewMouseDown += (s, e) => Squash(border, 0.97);
            button.PreviewMouseUp += (s, e) => Squash(border, 1);
            button.MouseLeave += (s, e) => Squash(border, 1);
            return button;
        }

        Button TextButton(string text, Brush color)
        {
            var label = new TextBlock { Text = text, FontSize = 13.5, FontWeight = FontWeights.SemiBold, Foreground = color, Padding = new Thickness(10, 6, 10, 6) };
            var button = new Button { Content = label, Cursor = Cursors.Hand, Template = BareTemplate() };
            button.MouseEnter += (s, e) => label.TextDecorations = TextDecorations.Underline;
            button.MouseLeave += (s, e) => label.TextDecorations = null;
            return button;
        }

        static ControlTemplate BareTemplate()
        {
            var t = new ControlTemplate(typeof(Button));
            t.VisualTree = new FrameworkElementFactory(typeof(ContentPresenter));
            return t;
        }

        static void Squash(Border b, double to)
        {
            var s = (ScaleTransform)b.RenderTransform;
            var a = new DoubleAnimation(to, TimeSpan.FromMilliseconds(120)) { EasingFunction = new CubicEase { EasingMode = EasingMode.EaseOut } };
            s.BeginAnimation(ScaleTransform.ScaleXProperty, a);
            s.BeginAnimation(ScaleTransform.ScaleYProperty, a);
        }

        Border Card(UIElement child)
        {
            return new Border { Background = p.Card, BorderBrush = p.CardLine, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(14), Padding = new Thickness(16, 12, 16, 12), Child = child };
        }

        Border Pill(string text, Brush color)
        {
            return new Border
            {
                CornerRadius = new CornerRadius(10),
                Background = p.PillBg,
                Padding = new Thickness(9, 3, 9, 4),
                VerticalAlignment = VerticalAlignment.Center,
                Child = new TextBlock { Text = text, FontSize = 12, FontWeight = FontWeights.SemiBold, Foreground = color }
            };
        }

        /// <summary>Swaps the window's content with a short fade and lift.</summary>
        void Present(FrameworkElement view)
        {
            if (NoAnim)
            {
                host.Children.Clear();
                host.Children.Add(view);
                return;
            }
            view.Opacity = 0;
            var shift = new TranslateTransform(0, 10);
            view.RenderTransform = shift;
            host.Children.Clear();
            host.Children.Add(view);
            var ease = new CubicEase { EasingMode = EasingMode.EaseOut };
            view.BeginAnimation(OpacityProperty, new DoubleAnimation(1, TimeSpan.FromMilliseconds(320)) { EasingFunction = ease });
            shift.BeginAnimation(TranslateTransform.YProperty, new DoubleAnimation(0, TimeSpan.FromMilliseconds(380)) { EasingFunction = ease });
        }

        // ---------- the home view ----------

        void Refresh()
        {
            try { found = installer.FindDiscord(); }
            catch { found = new List<DiscordInstall>(); }
            ShowHome();
        }

        void ShowHome()
        {
            var installed = found.Any(d => d.State == PatchState.Ours);
            var root = new DockPanel { Margin = new Thickness(36, 34, 36, 26), LastChildFill = true };

            var top = new StackPanel();
            top.Children.Add(Logo(76));
            var title = Label("Theme Forge", 28, p.Text, FontWeights.SemiBold, TextAlignment.Center);
            title.Margin = new Thickness(0, 18, 0, 6);
            top.Children.Add(title);
            var sub = Label(installed
                ? "ThemeEngine is installed. Your themes get 3D, cursor sparkles, typing sounds and moving backgrounds."
                : "Adds ThemeEngine to Discord, so themes from Theme Forge get 3D, cursor sparkles, typing sounds and moving backgrounds.", 14, p.Text2, FontWeights.Normal, TextAlignment.Center);
            sub.Margin = new Thickness(10, 0, 10, 26);
            top.Children.Add(sub);
            DockPanel.SetDock(top, Dock.Top);
            root.Children.Add(top);

            // bottom: the main button and the small ones
            var bottom = new StackPanel();
            DockPanel.SetDock(bottom, Dock.Bottom);
            if (found.Count == 0)
            {
                var get = PillButton("Get Discord", p.Blue, p.BlueHover, Brushes.White);
                get.Click += (s, e) => OpenUrl("https://discord.com/download");
                bottom.Children.Add(get);
                var again = TextButton("I've installed it, check again", p.Blue);
                again.HorizontalAlignment = HorizontalAlignment.Center;
                again.Margin = new Thickness(0, 8, 0, 0);
                again.Click += (s, e) => Refresh();
                bottom.Children.Add(again);
            }
            else
            {
                var running = found.Any(Installer.IsRunning);
                var main = PillButton(installed ? "Reinstall" : "Install", p.Blue, p.BlueHover, Brushes.White);
                main.Click += (s, e) => Run(true);
                bottom.Children.Add(main);
                var note = Label(running ? "Discord closes for a moment and opens again by itself." : "Takes a few seconds. Your themes and settings are kept.", 12.5, p.Text3, FontWeights.Normal, TextAlignment.Center);
                note.Margin = new Thickness(0, 10, 0, 0);
                bottom.Children.Add(note);
                if (installed)
                {
                    var links = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 6, 0, 0) };
                    var themes = TextButton("Open themes folder", p.Blue);
                    themes.Click += (s, e) => OpenThemes();
                    var remove = TextButton("Uninstall", p.Red);
                    remove.Click += (s, e) => ConfirmUninstall();
                    links.Children.Add(themes);
                    links.Children.Add(remove);
                    bottom.Children.Add(links);
                }
            }
            root.Children.Add(bottom);

            // middle: each Discord on this PC
            var middle = new StackPanel { VerticalAlignment = VerticalAlignment.Top };
            var heading = Label(found.Count == 1 ? "YOUR DISCORD" : "YOUR DISCORD APPS", 11.5, p.Text3, FontWeights.SemiBold);
            heading.Margin = new Thickness(4, 0, 0, 8);
            middle.Children.Add(heading);
            if (found.Count == 0)
            {
                middle.Children.Add(Card(Label("Discord isn't installed on this PC yet. Install the Discord desktop app first, then come back here.", 13.5, p.Text2, FontWeights.Normal)));
            }
            foreach (var d in found)
            {
                var row = new DockPanel();
                string status;
                Brush color;
                switch (d.State)
                {
                    case PatchState.Ours: status = "Installed"; color = p.Green; break;
                    case PatchState.OtherMod: status = "Has Vencord"; color = p.Text2; break;
                    case PatchState.Broken: status = "Needs a repair"; color = p.Red; break;
                    default: status = "Ready"; color = p.Blue; break;
                }
                var pill = Pill(status, color);
                DockPanel.SetDock(pill, Dock.Right);
                row.Children.Add(pill);
                var dot = new Ellipse { Width = 10, Height = 10, Fill = Installer.IsRunning(d) ? p.Green : p.Track, Margin = new Thickness(0, 0, 12, 0), VerticalAlignment = VerticalAlignment.Center, ToolTip = Installer.IsRunning(d) ? "Running" : "Not running" };
                row.Children.Add(dot);
                var names = new StackPanel();
                names.Children.Add(Label(d.Name, 15, p.Text, FontWeights.SemiBold));
                var version = d.LatestAppDir();
                names.Children.Add(Label("Version " + (version == null ? "?" : System.IO.Path.GetFileName(version).Substring(4)), 12.5, p.Text3, FontWeights.Normal));
                row.Children.Add(names);
                var card = Card(row);
                card.Margin = new Thickness(0, 0, 0, 8);
                middle.Children.Add(card);
            }
            if (found.Any(d => d.State == PatchState.OtherMod))
            {
                var hint = Label("Vencord is already set up here. Installing swaps it for the Theme Forge version, which is Vencord plus ThemeEngine. Uninstalling later puts your old setup back.", 12.5, p.Text3, FontWeights.Normal);
                hint.Margin = new Thickness(4, 4, 4, 0);
                middle.Children.Add(hint);
            }
            root.Children.Add(middle);
            Present(root);
        }

        // ---------- confirm uninstall ----------

        void ConfirmUninstall()
        {
            var root = new DockPanel { Margin = new Thickness(36, 60, 36, 26) };
            var top = new StackPanel();
            var circle = new Border { Width = 64, Height = 64, CornerRadius = new CornerRadius(32), Background = p.RedSoft, HorizontalAlignment = HorizontalAlignment.Center, Child = new TextBlock { Text = "↺", FontSize = 30, Foreground = p.Red, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center } };
            top.Children.Add(circle);
            var title = Label("Uninstall Theme Forge?", 24, p.Text, FontWeights.SemiBold, TextAlignment.Center);
            title.Margin = new Thickness(0, 18, 0, 8);
            top.Children.Add(title);
            top.Children.Add(Label("Discord goes back to how it was before. Your themes and settings stay where they are, so reinstalling later brings everything back.", 14, p.Text2, FontWeights.Normal, TextAlignment.Center));
            DockPanel.SetDock(top, Dock.Top);
            root.Children.Add(top);

            var bottom = new StackPanel { VerticalAlignment = VerticalAlignment.Bottom };
            var go = PillButton("Uninstall", p.Red, p.Red, Brushes.White);
            go.Click += (s, e) => Run(false);
            bottom.Children.Add(go);
            var cancel = TextButton("Cancel", p.Blue);
            cancel.HorizontalAlignment = HorizontalAlignment.Center;
            cancel.Margin = new Thickness(0, 8, 0, 0);
            cancel.Click += (s, e) => ShowHome();
            bottom.Children.Add(cancel);
            root.Children.Add(bottom);
            Present(root);
        }

        // ---------- working ----------

        void Run(bool install)
        {
            if (busy) return;
            busy = true;
            var steps = install
                ? new[] { "Closing Discord", "Copying files", "Connecting to Discord", "Starting Discord" }
                : new[] { "Closing Discord", "Giving Discord back its own files", "Removing Theme Forge's files", "Starting Discord" };

            List<Grid> marks;
            List<TextBlock> labels;
            Present(ProgressView(install, steps, out marks, out labels));

            var current = -1;
            Action<int, string> progress = (i, s) => Dispatcher.Invoke(() =>
            {
                for (var k = 0; k <= i && k < steps.Length; k++)
                {
                    if (k < i) SetDone(marks[k], labels[k]);
                    else if (k != current) SetActive(marks[k], labels[k]);
                }
                current = i;
            });

            Task.Run(() =>
            {
                Exception error = null;
                try
                {
                    if (install) installer.Install(found, progress);
                    else installer.Uninstall(found, progress);
                }
                catch (Exception e) { error = e; }
                Dispatcher.Invoke(() =>
                {
                    busy = false;
                    if (error != null) { ShowError(error); return; }
                    for (var k = 0; k < steps.Length; k++) SetDone(marks[k], labels[k]);
                    var t = new System.Windows.Threading.DispatcherTimer { Interval = TimeSpan.FromMilliseconds(450) };
                    t.Tick += (s, e) => { t.Stop(); ShowDone(install); };
                    t.Start();
                });
            });
        }

        FrameworkElement ProgressView(bool install, string[] steps, out List<Grid> marks, out List<TextBlock> labels)
        {
            var root = new StackPanel { Margin = new Thickness(56, 70, 56, 26) };
            root.Children.Add(Logo(64));
            var title = Label(install ? "Installing…" : "Uninstalling…", 24, p.Text, FontWeights.SemiBold, TextAlignment.Center);
            title.Margin = new Thickness(0, 18, 0, 30);
            root.Children.Add(title);
            marks = new List<Grid>();
            labels = new List<TextBlock>();
            var list = new StackPanel { HorizontalAlignment = HorizontalAlignment.Center };
            root.Children.Add(list);
            foreach (var s in steps)
            {
                var row = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 0, 0, 16) };
                var mark = new Grid { Width = 22, Height = 22, Margin = new Thickness(0, 0, 14, 0) };
                mark.Children.Add(new Ellipse { Stroke = p.Track, StrokeThickness = 2 });
                var label = Label(s, 15, p.Text3, FontWeights.Normal);
                label.VerticalAlignment = VerticalAlignment.Center;
                row.Children.Add(mark);
                row.Children.Add(label);
                list.Children.Add(row);
                marks.Add(mark);
                labels.Add(label);
            }
            return root;
        }

        // ---------- pictures of every screen, for checking the design without clicking through ----------

        public void Snap(string dir)
        {
            Directory.CreateDirectory(dir);
            Refresh();
            Save(dir, "1-home");
            ConfirmUninstall();
            Save(dir, "2-uninstall");
            var steps = new[] { "Closing Discord", "Copying files", "Connecting to Discord", "Starting Discord" };
            List<Grid> marks;
            List<TextBlock> labels;
            Present(ProgressView(true, steps, out marks, out labels));
            SetDone(marks[0], labels[0]);
            SetDone(marks[1], labels[1]);
            SetActive(marks[2], labels[2]);
            Save(dir, "3-working");
            ShowDone(true);
            Save(dir, "4-done");
            ShowError(new IOException("The process cannot access the file because it is being used by another process."));
            Save(dir, "5-error");
        }

        void Save(string dir, string name)
        {
            host.Background = p.Bg;
            host.Measure(new Size(ActualWidth, ActualHeight));
            host.Arrange(new Rect(0, 0, ((FrameworkElement)Content).ActualWidth, ((FrameworkElement)Content).ActualHeight));
            host.UpdateLayout();
            var w = (int)host.ActualWidth;
            var h = (int)host.ActualHeight;
            var bmp = new System.Windows.Media.Imaging.RenderTargetBitmap(w * 2, h * 2, 192, 192, PixelFormats.Pbgra32);
            bmp.Render(host);
            var png = new System.Windows.Media.Imaging.PngBitmapEncoder();
            png.Frames.Add(System.Windows.Media.Imaging.BitmapFrame.Create(bmp));
            using (var f = File.Create(System.IO.Path.Combine(dir, name + (p.Dark ? "-dark" : "-light") + ".png"))) png.Save(f);
        }

        void SetActive(Grid mark, TextBlock label)
        {
            mark.Children.Clear();
            // a small spinning arc
            var arc = new WPath { Stroke = p.Blue, StrokeThickness = 2.4, StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round, Data = Geometry.Parse("M 11,1.5 A 9.5,9.5 0 0 1 20.5,11"), RenderTransformOrigin = new Point(0.5, 0.5) };
            var spin = new RotateTransform();
            arc.RenderTransform = spin;
            spin.BeginAnimation(RotateTransform.AngleProperty, new DoubleAnimation(0, 360, TimeSpan.FromSeconds(0.8)) { RepeatBehavior = RepeatBehavior.Forever });
            mark.Children.Add(new Ellipse { Stroke = p.Track, StrokeThickness = 2 });
            mark.Children.Add(arc);
            label.Foreground = p.Text;
            label.FontWeight = FontWeights.SemiBold;
        }

        void SetDone(Grid mark, TextBlock label)
        {
            if (mark.Tag as string == "done") return;
            mark.Tag = "done";
            mark.Children.Clear();
            var circle = new Ellipse { Fill = p.Green };
            var tick = new WPath { Stroke = Brushes.White, StrokeThickness = 2.2, StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round, StrokeLineJoin = PenLineJoin.Round, Data = Geometry.Parse("M 6.5,11.5 L 9.8,14.6 L 15.8,8") };
            mark.Children.Add(circle);
            mark.Children.Add(tick);
            var pop = new ScaleTransform(0.6, 0.6);
            mark.RenderTransformOrigin = new Point(0.5, 0.5);
            mark.RenderTransform = pop;
            var spring = new DoubleAnimation(1, TimeSpan.FromMilliseconds(380)) { EasingFunction = new BackEase { Amplitude = 0.5, EasingMode = EasingMode.EaseOut } };
            pop.BeginAnimation(ScaleTransform.ScaleXProperty, spring);
            pop.BeginAnimation(ScaleTransform.ScaleYProperty, spring);
            label.Foreground = p.Text2;
            label.FontWeight = FontWeights.Normal;
        }

        void ShowDone(bool installed)
        {
            var root = new DockPanel { Margin = new Thickness(36, 70, 36, 26) };
            var top = new StackPanel();
            var circle = new Grid { Width = 76, Height = 76, HorizontalAlignment = HorizontalAlignment.Center };
            circle.Children.Add(new Ellipse { Fill = p.Green });
            circle.Children.Add(new WPath { Stroke = Brushes.White, StrokeThickness = 5, StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round, StrokeLineJoin = PenLineJoin.Round, Data = Geometry.Parse("M 23,39 L 33,49 L 53,28") });
            top.Children.Add(circle);
            var title = Label(installed ? "You're all set" : "Uninstalled", 26, p.Text, FontWeights.SemiBold, TextAlignment.Center);
            title.Margin = new Thickness(0, 20, 0, 8);
            top.Children.Add(title);
            top.Children.Add(Label(installed
                ? "ThemeEngine is in Discord. Put a theme from Theme Forge in your themes folder and turn it on under Settings → Vencord → Themes."
                : "Discord is back to how it was. Your themes and settings are still in the Vencord folder.", 14, p.Text2, FontWeights.Normal, TextAlignment.Center));
            DockPanel.SetDock(top, Dock.Top);
            root.Children.Add(top);

            var bottom = new StackPanel { VerticalAlignment = VerticalAlignment.Bottom };
            var done = PillButton("Done", p.Blue, p.BlueHover, Brushes.White);
            done.Click += (s, e) => Close();
            if (installed)
            {
                var themes = PillButton("Open themes folder", p.Soft, p.SoftHover, p.Text);
                themes.Margin = new Thickness(0, 0, 0, 10);
                themes.Click += (s, e) => OpenThemes();
                bottom.Children.Add(themes);
            }
            bottom.Children.Add(done);
            root.Children.Add(bottom);
            Present(root);
        }

        void ShowError(Exception error)
        {
            var root = new DockPanel { Margin = new Thickness(36, 70, 36, 26) };
            var top = new StackPanel();
            var circle = new Border { Width = 64, Height = 64, CornerRadius = new CornerRadius(32), Background = p.Red, HorizontalAlignment = HorizontalAlignment.Center, Child = new TextBlock { Text = "!", FontSize = 34, FontWeight = FontWeights.Bold, Foreground = Brushes.White, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center } };
            top.Children.Add(circle);
            var title = Label("That didn't work", 24, p.Text, FontWeights.SemiBold, TextAlignment.Center);
            title.Margin = new Thickness(0, 18, 0, 8);
            top.Children.Add(title);
            var message = error is UnauthorizedAccessException || error is IOException
                ? "A Discord file was still in use. Close Discord completely (also from the tray, next to the clock) and try again."
                : error.Message;
            top.Children.Add(Label(message, 14, p.Text2, FontWeights.Normal, TextAlignment.Center));
            var details = Label(error.GetType().Name + ": " + error.Message, 11.5, p.Text3, FontWeights.Normal, TextAlignment.Center);
            details.Margin = new Thickness(0, 14, 0, 0);
            top.Children.Add(details);
            DockPanel.SetDock(top, Dock.Top);
            root.Children.Add(top);
            var retry = PillButton("Try again", p.Blue, p.BlueHover, Brushes.White);
            retry.VerticalAlignment = VerticalAlignment.Bottom;
            retry.Click += (s, e) => Refresh();
            root.Children.Add(retry);
            Present(root);
        }

        void OpenThemes()
        {
            var dir = Installer.ThemesFolder();
            Directory.CreateDirectory(dir);
            Process.Start("explorer.exe", "\"" + dir + "\"");
        }

        static void OpenUrl(string url)
        {
            try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch { }
        }
    }
}
