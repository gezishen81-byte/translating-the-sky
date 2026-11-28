using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

internal static class DesktopLauncher
{
    private static readonly string[] Files =
    {
        "index.html", "index.en.html", "mobile.js", "mobile.css", "language.js", "language.css", "en/mobile.js", "en/sky-catalog.js", "en/solar-lab.js", "en/story-data.js", "en/world-play.js", "en/world-render.js", "en/world.css", "world.css", "world-play.js", "world-render.js", "sky-catalog.js", "story-data.js",
        "solar-lab.js", "classic.html", "styles.css", "app.js", "cover-stars-v3.png",
        "portrait-yuan-tong.png", "portrait-mashayihei.png", "portrait-zhang-fu.png"
    };

    [STAThread]
    private static void Main()
    {
        try
        {
            string folder = AppDomain.CurrentDomain.BaseDirectory;
            if (!Array.TrueForAll(Files, file => File.Exists(Path.Combine(folder, file))))
                folder = Unpack();
            string browser = FindBrowser();
            if (browser == null)
            {
                MessageBox.Show("�밲װ Microsoft Edge �� Google Chrome ��򿪹۲�̨��", "��������");
                return;
            }
            string uri = new Uri(Path.Combine(folder, "index.html")).AbsoluteUri;
            Process.Start(new ProcessStartInfo
            {
                FileName = browser,
                Arguments = "--app=\"" + uri + "\" --start-maximized",
                UseShellExecute = false
            });
        }
        catch (Exception error)
        {
            MessageBox.Show(error.Message, "�޷���ɽ��۲�̨", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    private static string FindBrowser()
    {
        var folders = new[] {
            Environment.SpecialFolder.ProgramFilesX86,
            Environment.SpecialFolder.ProgramFiles,
            Environment.SpecialFolder.LocalApplicationData
        };
        foreach (string path in new[] { @"Microsoft\Edge\Application\msedge.exe", @"Google\Chrome\Application\chrome.exe" })
        {
            foreach (var folder in folders)
            {
                string browser = Path.Combine(Environment.GetFolderPath(folder), path);
                if (File.Exists(browser)) return browser;
            }
        }
        return null;
    }

    private static string Unpack()
    {
        var assembly = Assembly.GetExecutingAssembly();
        string folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "OneSkyObservatory", assembly.ManifestModule.ModuleVersionId.ToString("N"));
        Directory.CreateDirectory(folder);
        foreach (string file in Files)
        {
            string target = Path.Combine(folder, file);
            Directory.CreateDirectory(Path.GetDirectoryName(target));
            if (File.Exists(target)) continue;
            string pending = target + "." + Guid.NewGuid().ToString("N") + ".part";
            try
            {
                using (var source = assembly.GetManifestResourceStream(file))
                using (var output = File.Create(pending))
                    source.CopyTo(output);
                try { File.Move(pending, target); }
                catch (IOException) { if (!File.Exists(target)) throw; }
            }
            finally { if (File.Exists(pending)) File.Delete(pending); }
        }
        return folder;
    }
}

