// Windows x64 supervisor for one disposable export. The worker cannot begin
// reading its instructions until it and all future children are in the job.
using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

static class ExportJob {
    [StructLayout(LayoutKind.Sequential)]
    struct Limits {
        public long ProcessTime,JobTime;
        public uint Flags;
        public UIntPtr Minimum,Maximum;
        public uint Processes;
        public UIntPtr Affinity;
        public uint Priority,Scheduling;
        public ulong Read,Write,Other,ReadBytes,WriteBytes,OtherBytes;
        public UIntPtr ProcessMemory,JobMemory,PeakProcess,PeakJob;
    }
    [DllImport("kernel32.dll")] static extern IntPtr CreateJobObject(IntPtr attributes,string name);
    [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr job,int kind,ref Limits limits,int size);
    [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr job,IntPtr process);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    static volatile bool cancelled;
    static long Size(string dir){
        long total=0;
        foreach(var entry in new DirectoryInfo(dir).EnumerateFileSystemInfos()){
            try{
                if((entry.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("Unexpected link in scratch.");
                total+=entry is DirectoryInfo?Size(entry.FullName):((FileInfo)entry).Length;
            }catch(FileNotFoundException){}catch(DirectoryNotFoundException){}
        }
        return total;
    }
    static void Remove(string dir){
        for(int i=0;;i++){
            try{Directory.Delete(dir,true);return;}
            catch(IOException){if(i>=30)throw;Thread.Sleep(100);}
            catch(UnauthorizedAccessException){if(i>=30)throw;Thread.Sleep(100);}
        }
    }
    static int Main(string[] args){
        try{return Run(args);}
        catch(Exception e){Console.Error.WriteLine("Export stopped. "+e.Message);return 1;}
    }
    static int Run(string[] args){
        string tools=AppDomain.CurrentDomain.BaseDirectory;
        if(args.Length!=5||!Environment.Is64BitProcess)throw new Exception("Windows x64 is required.");
        foreach(string path in new[]{tools,args[0],args[1],args[2],args[3],args[4]})
            if(new DriveInfo(Path.GetPathRoot(path)).DriveType!=DriveType.Fixed)
                throw new Exception("Choose local fixed drives for your workspace and tools.");
        string root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"StillwindExport");
        if(!Path.IsPathRooted(root)||new DriveInfo(Path.GetPathRoot(root)).DriveType!=DriveType.Fixed)
            throw new Exception("A local user temp folder is required.");
        Directory.CreateDirectory(root);
        if((File.GetAttributes(root)&FileAttributes.ReparsePoint)!=0)throw new Exception("Unsafe scratch directory.");
        string dir=Path.Combine(root,Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        var job=CreateJobObject(IntPtr.Zero,null);
        try{
            // KILL_ON_JOB_CLOSE | JOB_MEMORY | ACTIVE_PROCESS
            var limits=new Limits{Flags=0x2000|0x200|8,JobMemory=new UIntPtr(4UL*1024*1024*1024),Processes=32};
            if(job==IntPtr.Zero||!SetInformationJobObject(job,9,ref limits,Marshal.SizeOf(limits)))
                throw new Exception("Windows job limits unavailable.");
            var info=new ProcessStartInfo(args[0],"--max-old-space-size=1024 \""+
                Path.GetFullPath(Path.Combine(tools,@"..\export-worker.cjs"))+"\""){
                WorkingDirectory=dir,UseShellExecute=false,RedirectStandardInput=true,CreateNoWindow=true};
            foreach(string key in new[]{"TMP","TEMP","TMPDIR"})
                info.EnvironmentVariables[key]=dir;
            info.EnvironmentVariables["STILLWIND_CHROME_VERSION"]=FileVersionInfo.GetVersionInfo(args[2]).FileVersion;
            var parent=new StreamReader(Console.OpenStandardInput(),new UTF8Encoding(false,true));
            var command=parent.ReadLine();
            if(String.IsNullOrEmpty(command))return 1;
            // The parent keeps this pipe open for the duration of the job.
            var watch=new Thread(()=>{
                try{parent.ReadLine();}catch(IOException){}
                cancelled=true;
            }){IsBackground=true};
            watch.Start();
            var timer=Stopwatch.StartNew();
            using(var worker=Process.Start(info)){
                if(!AssignProcessToJobObject(job,worker.Handle)){
                    worker.Kill();throw new Exception("Could not contain export processes.");
                }
                var bytes=Encoding.UTF8.GetBytes(command);
                worker.StandardInput.BaseStream.Write(bytes,0,bytes.Length);
                worker.StandardInput.Close();
                for(;;){
                    bool finished=worker.WaitForExit(200);
                    if(cancelled)throw new Exception("Cancelled.");
                    if(timer.Elapsed.TotalMinutes>15)throw new Exception("15 minute export limit exceeded.");
                    if(Size(dir)>2L*1024*1024*1024)throw new Exception("2 GiB temporary storage limit exceeded.");
                    if(finished)break;
                }
                if(worker.ExitCode!=0)return 1;
                // Close the job before publishing, even if a browser child lingered.
                CloseHandle(job);job=IntPtr.Zero;
                var destination=Path.GetDirectoryName(args[3]);
                var staged=Path.Combine(destination,".stillwind-"+Guid.NewGuid().ToString("N")+".tmp");
                bool created=false;
                try{
                    using(var source=File.OpenRead(Path.Combine(dir,"loop.mp4")))
                    using(var target=File.Open(staged,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                        created=true;
                        source.CopyTo(target);
                        target.Flush(true);
                    }
                    if(cancelled||timer.Elapsed.TotalMinutes>15)throw new Exception("Export interrupted.");
                    File.Move(staged,args[3]);
                    created=false;
                }finally{if(created)File.Delete(staged);}
                return 0;
            }
        }finally{
            if(job!=IntPtr.Zero)CloseHandle(job);
            Remove(dir);
        }
    }
}
