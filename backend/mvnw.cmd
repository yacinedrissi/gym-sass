@REM ----------------------------------------------------------------------------
@REM Apache Maven Wrapper startup script for Windows (simplified)
@REM ----------------------------------------------------------------------------

@echo off
setlocal

set "BASE_DIR=%~dp0"
set "BASE_DIR=%BASE_DIR:~0,-1%"
set "WRAPPER_JAR=%BASE_DIR%\.mvn\wrapper\maven-wrapper.jar"
set "WRAPPER_PROPERTIES=%BASE_DIR%\.mvn\wrapper\maven-wrapper.properties"

if not exist "%WRAPPER_JAR%" (
    for /f "tokens=1,* delims==" %%A in ('findstr /B "wrapperUrl=" "%WRAPPER_PROPERTIES%"') do set "WRAPPER_URL=%%B"
    powershell -Command "Invoke-WebRequest -Uri '%WRAPPER_URL%' -OutFile '%WRAPPER_JAR%'"
)

if "%JAVA_HOME%"=="" (
    set "JAVACMD=java"
) else (
    set "JAVACMD=%JAVA_HOME%\bin\java"
)

"%JAVACMD%" ^
    -classpath "%WRAPPER_JAR%" ^
    "-Dmaven.multiModuleProjectDirectory=%BASE_DIR%" ^
    org.apache.maven.wrapper.MavenWrapperMain %*

endlocal
