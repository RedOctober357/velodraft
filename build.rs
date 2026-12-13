fn main(){
    println!("cargo:rerun-if-changed=build.rs");
    println!("cargo:rerun-if-changed=dist/brand.ico");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref()==Ok("windows")&&std::env::var_os("CARGO_FEATURE_DESKTOP").is_some(){
        let mut r=winresource::WindowsResource::new();
        r.set("ProductName","Velodraft").set("FileDescription","Velodraft bicycle design and workshop");
        if std::path::Path::new("dist/brand.ico").exists(){r.set_icon("dist/brand.ico");}
        r.compile().expect("Unable to embed Windows resources");
    }
}
